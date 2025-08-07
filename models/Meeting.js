const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  email: {
    type: String,
    required: true
  },
  name: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'declined'],
    default: 'pending'
  },
  reminderSent: {
    type: Boolean,
    default: false
  }
});

const meetingSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Meeting title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  startDate: {
    type: Date,
    required: [true, 'Start date is required'],
    validate: {
      validator: function(v) {
        return v > new Date();
      },
      message: 'Start date must be in the future'
    }
  },
  endDate: {
    type: Date,
    required: [true, 'End date is required'],
    validate: {
      validator: function(v) {
        return v > this.startDate;
      },
      message: 'End date must be after start date'
    }
  },
  location: {
    type: String,
    trim: true
  },
  meetingLink: {
    type: String,
    trim: true
  },
  organizer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  participants: [participantSchema],
  status: {
    type: String,
    enum: ['scheduled', 'cancelled', 'completed'],
    default: 'scheduled'
  },
  reminderSent: {
    type: Boolean,
    default: false
  },
  invitesSent: {
    type: Boolean,
    default: false
  },
  maxParticipants: {
    type: Number,
    default: 50,
    min: 1
  },
  isRecurring: {
    type: Boolean,
    default: false
  },
  recurrencePattern: {
    frequency: {
      type: String,
      enum: ['daily', 'weekly', 'monthly'],
      default: 'weekly'
    },
    interval: {
      type: Number,
      default: 1
    },
    endDate: Date
  }
}, {
  timestamps: true
});


meetingSchema.index({ startDate: 1, status: 1 });
meetingSchema.index({ organizer: 1 });
meetingSchema.index({ 'participants.user': 1 });


meetingSchema.virtual('duration').get(function() {
  return this.endDate - this.startDate;
});

meetingSchema.methods.addParticipant = function(email, name, userId = null) {
  const existingParticipant = this.participants.find(p => p.email === email);
  if (existingParticipant) {
    return false; 
  }
  
  this.participants.push({
    user: userId,
    email: email,
    name: name,
    status: 'pending'
  });
  return true;
};


meetingSchema.methods.updateParticipantStatus = function(email, status) {
  const participant = this.participants.find(p => p.email === email);
  if (participant) {
    participant.status = status;
    return true;
  }
  return false;
};

module.exports = mongoose.model('Meeting', meetingSchema);
