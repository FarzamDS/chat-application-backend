const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Chat = require('../models/Chat');
const Message = require('../models/Message');
const config = require('../config');

// Store typing users for each chat
const typingUsers = new Map();

const socketAuth = async (socket, next) => {
  try {
    const token = socket.handshake.auth.token;
    
    if (!token) {
      return next(new Error('Authentication error: No token provided'));
    }

    const decoded = jwt.verify(token, config.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user) {
      return next(new Error('Authentication error: User not found'));
    }

    socket.userId = user._id.toString();
    socket.user = user;
    next();
  } catch (error) {
    next(new Error('Authentication error: Invalid token'));
  }
};

const handleConnection = (io) => {
  return async (socket) => {
    console.log(`User ${socket.user.username} connected`);

    // Update user online status
    await User.findByIdAndUpdate(socket.userId, {
      isOnline: true,
      lastSeen: new Date()
    });

    // Join user to their chat rooms
    const userChats = await Chat.find({
      participants: socket.userId
    });

    userChats.forEach(chat => {
      socket.join(chat._id.toString());
    });

    // Notify other users that this user is online
    socket.broadcast.emit('user_online', {
      userId: socket.userId,
      username: socket.user.username,
      isOnline: true
    });

    // Handle joining a chat room
    socket.on('join_chat', async (chatId) => {
      try {
        const chat = await Chat.findOne({
          _id: chatId,
          participants: socket.userId
        });

        if (chat) {
          socket.join(chatId);
          socket.emit('joined_chat', { chatId, success: true });
        } else {
          socket.emit('joined_chat', { chatId, success: false, error: 'Chat not found' });
        }
      } catch (error) {
        socket.emit('joined_chat', { chatId, success: false, error: 'Server error' });
      }
    });

    // Handle leaving a chat room
    socket.on('leave_chat', (chatId) => {
      socket.leave(chatId);
      socket.emit('left_chat', { chatId });
    });

    // Handle sending messages
    socket.on('send_message', async (data) => {
      try {
        const { chatId, content, type = 'text', replyTo } = data;

        // Verify user is participant
        const chat = await Chat.findOne({
          _id: chatId,
          participants: socket.userId
        });

        if (!chat) {
          socket.emit('message_error', { error: 'Chat not found' });
          return;
        }

        // Create message
        const message = new Message({
          chat: chatId,
          sender: socket.userId,
          content,
          type,
          replyTo
        });

        await message.save();

        // Update chat's last message
        chat.lastMessage = message._id;
        chat.lastMessageAt = new Date();
        await chat.save();

        // Populate message with sender info
        const populatedMessage = await Message.findById(message._id)
          .populate('sender', 'username avatar')
          .populate('replyTo');

        // Emit to all users in the chat
        io.to(chatId).emit('new_message', populatedMessage);

        // Emit to chat participants for chat list updates
        chat.participants.forEach(participantId => {
          if (participantId.toString() !== socket.userId) {
            io.to(participantId.toString()).emit('chat_updated', {
              chatId,
              lastMessage: populatedMessage,
              lastMessageAt: chat.lastMessageAt
            });
          }
        });

      } catch (error) {
        console.error('Send message error:', error);
        socket.emit('message_error', { error: 'Failed to send message' });
      }
    });

    // Handle typing indicators
    socket.on('typing_start', (data) => {
      const { chatId } = data;
      
      if (!typingUsers.has(chatId)) {
        typingUsers.set(chatId, new Set());
      }
      
      typingUsers.get(chatId).add(socket.userId);
      
      socket.to(chatId).emit('user_typing', {
        chatId,
        userId: socket.userId,
        username: socket.user.username,
        isTyping: true
      });
    });

    socket.on('typing_stop', (data) => {
      const { chatId } = data;
      
      if (typingUsers.has(chatId)) {
        typingUsers.get(chatId).delete(socket.userId);
        
        if (typingUsers.get(chatId).size === 0) {
          typingUsers.delete(chatId);
        }
      }
      
      socket.to(chatId).emit('user_typing', {
        chatId,
        userId: socket.userId,
        username: socket.user.username,
        isTyping: false
      });
    });

    // Handle message read status
    socket.on('mark_as_read', async (data) => {
      try {
        const { chatId, messageId } = data;

        // Verify user is participant
        const chat = await Chat.findOne({
          _id: chatId,
          participants: socket.userId
        });

        if (!chat) {
          return;
        }

        // Update message read status
        await Message.findByIdAndUpdate(messageId, {
          $addToSet: {
            isRead: {
              user: socket.userId,
              readAt: new Date()
            }
          }
        });

        // Notify other participants
        socket.to(chatId).emit('message_read', {
          chatId,
          messageId,
          userId: socket.userId,
          username: socket.user.username
        });

      } catch (error) {
        console.error('Mark as read error:', error);
      }
    });

    // Handle disconnect
    socket.on('disconnect', async () => {
      console.log(`User ${socket.user.username} disconnected`);

      // Update user offline status
      await User.findByIdAndUpdate(socket.userId, {
        isOnline: false,
        lastSeen: new Date()
      });

      // Remove from typing indicators
      for (const [chatId, users] of typingUsers.entries()) {
        if (users.has(socket.userId)) {
          users.delete(socket.userId);
          if (users.size === 0) {
            typingUsers.delete(chatId);
          }
          
          socket.to(chatId).emit('user_typing', {
            chatId,
            userId: socket.userId,
            username: socket.user.username,
            isTyping: false
          });
        }
      }

      // Notify other users that this user is offline
      socket.broadcast.emit('user_offline', {
        userId: socket.userId,
        username: socket.user.username,
        isOnline: false
      });
    });
  };
};

module.exports = {
  socketAuth,
  handleConnection
};
