# Meeting Scheduler

A full-featured meeting scheduling application built with Node.js, Express, MongoDB, and EJS. This application provides user authentication, meeting management, email notifications, and analytics using MongoDB aggregation.

## Features

- **User Authentication**
  - JWT-based authentication
  - Secure password hashing with bcrypt
  - Login/Signup functionality
  - Session management with cookies

- **Meeting Management**
  - Schedule meetings with multiple participants
  - Meeting details (title, description, date/time, location, online links)
  - Meeting status tracking (scheduled, completed, cancelled)
  - Participant response tracking (accepted, declined, pending)

- **Email Notifications**
  - Automatic meeting invitations
  - Reminder emails sent 24 hours before meetings
  - HTML email templates with meeting details
  - Participant response tracking via email links

- **Analytics Dashboard**
  - MongoDB aggregation for meeting statistics
  - Meeting trends over time
  - Participation analytics
  - Meeting duration insights
  - Visual charts and graphs

- **Responsive Design**
  - Bootstrap 5 for modern UI
  - Mobile-friendly interface
  - Interactive dashboards
  - Real-time updates

## Technology Stack

- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose
- **Templating**: EJS
- **Authentication**: JWT (JSON Web Tokens)
- **Email**: Nodemailer
- **Styling**: Bootstrap 5, Font Awesome
- **Charts**: Chart.js
- **Security**: Helmet, Rate Limiting, CORS

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd meeting-scheduler
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   
   Create a `.env` file in the root directory:
   ```
   PORT=3000
   MONGODB_URI=mongodb://localhost:27017/meeting_scheduler
   JWT_SECRET=your_super_secret_jwt_key_here_make_it_long_and_complex
   EMAIL_HOST=smtp.gmail.com
   EMAIL_PORT=587
   EMAIL_USER=your_email@gmail.com
   EMAIL_PASS=your_app_password
   NODE_ENV=development
   BASE_URL=http://localhost:3000
   ```

4. **Set up MongoDB**
   
   Make sure MongoDB is running on your system. The application will automatically create the database and collections.

5. **Configure Email Service**
   
   For Gmail:
   - Enable 2-factor authentication
   - Generate an app-specific password
   - Use the app password in the `EMAIL_PASS` environment variable

## Running the Application

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

The application will be available at `http://localhost:3000`

## Project Structure

```
meeting-scheduler/
├── controllers/          # Business logic controllers
│   └── emailService.js  # Email service for invitations and reminders
├── middleware/           # Express middleware
│   └── auth.js          # Authentication middleware
├── models/              # Mongoose schemas
│   ├── User.js         # User model
│   └── Meeting.js      # Meeting model
├── public/             # Static assets
│   ├── css/           # Stylesheets
│   └── js/            # Client-side JavaScript
├── routes/             # Express routes
│   ├── auth.js        # Authentication routes
│   └── meetings.js    # Meeting management routes
├── views/              # EJS templates
│   ├── auth/          # Authentication pages
│   ├── meetings/      # Meeting management pages
│   └── partials/      # Reusable components
├── server.js           # Main server file
├── package.json        # Dependencies and scripts
└── .env               # Environment variables
```

## Key Features Explained

### MongoDB Aggregation

The application uses MongoDB aggregation pipelines for analytics:

```javascript

const analyticsData = await Meeting.aggregate([
  {
    $match: {
      $or: [
        { organizer: userId },
        { 'participants.user': userId }
      ]
    }
  },
  {
    $facet: {
      monthlyMeetings: [
        {
          $group: {
            _id: {
              year: { $year: '$startDate' },
              month: { $month: '$startDate' }
            },
            count: { $sum: 1 },
            totalDuration: {
              $sum: {
                $divide: [
                  { $subtract: ['$endDate', '$startDate'] },
                  1000 * 60 * 60 // Convert to hours
                ]
              }
            }
          }
        }
      ],
      statusBreakdown: [
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 }
          }
        }
      ]
    }
  }
]);
```

### JWT Authentication

Secure authentication with JWT tokens:

```javascript

const generateToken = (userId) => {
  return jwt.sign(
    { userId }, 
    process.env.JWT_SECRET, 
    { expiresIn: '7d' }
  );
};


const authenticateToken = async (req, res, next) => {
  const token = req.cookies.token || req.header('Authorization')?.replace('Bearer ', '');
  
  if (!token) {
    return res.status(401).json({ 
      success: false, 
      message: 'Access denied. No token provided.' 
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-password');
    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid token.' });
  }
};
```

### Email Service

Automated email notifications with HTML templates:

```javascript

async function sendMeetingInvitations(meeting) {
  await meeting.populate('organizer', 'name email');
  
  for (const participant of meeting.participants) {
    const subject = `Meeting Invitation: ${meeting.title}`;
    const html = generateMeetingInviteHTML(meeting, participant.email);
    
    await sendEmail(participant.email, subject, html);
  }
  
  meeting.invitesSent = true;
  await meeting.save();
}


cron.schedule('0 * * * *', () => {
  sendMeetingReminders();
});
```

## API Endpoints

### Authentication
- `POST /auth/login` - User login
- `POST /auth/signup` - User registration
- `GET /auth/logout` - User logout
- `GET /auth/dashboard` - User dashboard

### Meetings
- `GET /meetings` - List user's meetings
- `POST /meetings/create` - Create new meeting
- `GET /meetings/:id` - Get meeting details
- `POST /meetings/:id/respond` - Respond to meeting invitation
- `GET /meetings/analytics` - Get meeting analytics (uses MongoDB aggregation)
- `GET /meetings/stats` - Get dashboard statistics

## Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt with salt rounds
- **Rate Limiting**: Prevents abuse and brute force attacks
- **CORS Protection**: Cross-origin resource sharing controls
- **Helmet**: Security headers for Express
- **Input Validation**: Server-side validation for all inputs
- **SQL Injection Prevention**: MongoDB's natural protection

## Database Schema

### User Schema
```javascript
{
  name: String (required),
  email: String (required, unique),
  password: String (required, hashed),
  role: String (enum: 'user', 'admin'),
  isActive: Boolean,
  lastLogin: Date,
  timestamps: true
}
```

### Meeting Schema
```javascript
{
  title: String (required),
  description: String,
  startDate: Date (required),
  endDate: Date (required),
  location: String,
  meetingLink: String,
  organizer: ObjectId (required),
  participants: [{
    user: ObjectId,
    email: String,
    name: String,
    status: String (enum: 'pending', 'accepted', 'declined')
  }],
  status: String (enum: 'scheduled', 'cancelled', 'completed'),
  reminderSent: Boolean,
  invitesSent: Boolean,
  timestamps: true
}
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/new-feature`)
3. Commit your changes (`git commit -am 'Add new feature'`)
4. Push to the branch (`git push origin feature/new-feature`)
5. Create a Pull Request

## License

This project is licensed under the MIT License.

## Support

For support and questions, please open an issue in the repository or contact the development team.
