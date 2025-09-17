# Chat Application Backend

Node.js backend for the real-time chat application with Express, Socket.IO, and MongoDB.

## Features

- JWT Authentication
- Real-time messaging with Socket.IO
- MongoDB data persistence
- User presence tracking
- Typing indicators
- Message read status
- RESTful API endpoints

## Quick Start

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:
```bash
# Create .env file
PORT=5000
MONGODB_URI=mongodb://localhost:27017/chat-application
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
NODE_ENV=development
```

3. Start the server:
```bash
# Development
npm run dev

# Production
npm start
```

## API Documentation

### Authentication Routes

#### Register User
```http
POST /api/auth/register
Content-Type: application/json

{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "password123"
}
```

#### Login User
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}
```

#### Get Current User
```http
GET /api/auth/me
Authorization: Bearer <token>
```

#### Logout User
```http
POST /api/auth/logout
Authorization: Bearer <token>
```

### Chat Routes

#### Get User Chats
```http
GET /api/chat
Authorization: Bearer <token>
```

#### Create New Chat
```http
POST /api/chat
Authorization: Bearer <token>
Content-Type: application/json

{
  "type": "private",
  "participants": ["user_id_1", "user_id_2"]
}

// For group chat
{
  "type": "group",
  "name": "My Group",
  "participants": ["user_id_1", "user_id_2", "user_id_3"]
}
```

#### Get Chat Messages
```http
GET /api/chat/:chatId/messages?page=1&limit=50
Authorization: Bearer <token>
```

#### Send Message
```http
POST /api/chat/:chatId/messages
Authorization: Bearer <token>
Content-Type: application/json

{
  "content": "Hello, world!",
  "type": "text"
}
```

#### Search Users
```http
GET /api/chat/users/search?q=john
Authorization: Bearer <token>
```

## Socket.IO Events

### Client to Server Events

#### Join Chat Room
```javascript
socket.emit('join_chat', { chatId: 'chat_id' });
```

#### Leave Chat Room
```javascript
socket.emit('leave_chat', { chatId: 'chat_id' });
```

#### Send Message
```javascript
socket.emit('send_message', {
  chatId: 'chat_id',
  content: 'Hello!',
  type: 'text'
});
```

#### Typing Indicators
```javascript
// Start typing
socket.emit('typing_start', { chatId: 'chat_id' });

// Stop typing
socket.emit('typing_stop', { chatId: 'chat_id' });
```

#### Mark Message as Read
```javascript
socket.emit('mark_as_read', {
  chatId: 'chat_id',
  messageId: 'message_id'
});
```

### Server to Client Events

#### New Message
```javascript
socket.on('new_message', (message) => {
  console.log('New message:', message);
});
```

#### User Typing
```javascript
socket.on('user_typing', (data) => {
  console.log(`${data.username} is typing: ${data.isTyping}`);
});
```

#### User Online/Offline
```javascript
socket.on('user_online', (user) => {
  console.log(`${user.username} is online`);
});

socket.on('user_offline', (user) => {
  console.log(`${user.username} is offline`);
});
```

#### Chat Updated
```javascript
socket.on('chat_updated', (data) => {
  console.log('Chat updated:', data);
});
```

## Database Models

### User Model
```javascript
{
  username: String (required, unique),
  email: String (required, unique),
  password: String (required, hashed),
  avatar: String (optional),
  isOnline: Boolean (default: false),
  lastSeen: Date (default: now)
}
```

### Chat Model
```javascript
{
  name: String (required for groups),
  type: String (enum: ['private', 'group']),
  participants: [ObjectId] (required),
  createdBy: ObjectId (required),
  lastMessage: ObjectId (optional),
  lastMessageAt: Date (default: now)
}
```

### Message Model
```javascript
{
  chat: ObjectId (required),
  sender: ObjectId (required),
  content: String (required),
  type: String (enum: ['text', 'image', 'file']),
  isRead: [{
    user: ObjectId,
    readAt: Date
  }],
  replyTo: ObjectId (optional)
}
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 5000 |
| `MONGODB_URI` | MongoDB connection string | mongodb://localhost:27017/chat-application |
| `JWT_SECRET` | JWT signing secret | your-super-secret-jwt-key-change-this-in-production |
| `NODE_ENV` | Environment | development |

## Security Features

- JWT token authentication
- Password hashing with bcryptjs
- Input validation with express-validator
- CORS configuration
- Error handling and logging
- Rate limiting (can be added)

## Error Handling

The API returns consistent error responses:

```javascript
// Validation Error
{
  "errors": [
    {
      "msg": "Username must be between 3 and 30 characters",
      "param": "username",
      "location": "body"
    }
  ]
}

// General Error
{
  "message": "Error description"
}
```

## Development

### Scripts
- `npm start` - Start production server
- `npm run dev` - Start development server with nodemon

### Dependencies
- express - Web framework
- socket.io - Real-time communication
- mongoose - MongoDB ODM
- jsonwebtoken - JWT authentication
- bcryptjs - Password hashing
- cors - CORS middleware
- express-validator - Input validation

## Production Deployment

1. Set production environment variables
2. Use a production MongoDB instance
3. Configure CORS for your domain
4. Use PM2 or similar for process management
5. Set up SSL/TLS certificates
6. Configure reverse proxy (nginx)

## Testing

```bash
# Run tests (if implemented)
npm test

# Test API endpoints
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"test","email":"test@example.com","password":"password123"}'
```
