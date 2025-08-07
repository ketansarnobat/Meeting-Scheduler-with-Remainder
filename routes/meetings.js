const express = require('express');
const Meeting = require('../models/Meeting');
const User = require('../models/User');
const { authenticateToken } = require('../middleware/auth');
const emailService = require('../controllers/emailService');
const moment = require('moment');
const router = express.Router();


router.use(authenticateToken);


router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    
    const query = {
      $or: [
        { organizer: req.user._id },
        { 'participants.user': req.user._id }
      ]
    };

    const meetings = await Meeting.find(query)
      .populate('organizer', 'name email')
      .sort({ startDate: -1 })
      .skip(skip)
      .limit(limit);

    const totalMeetings = await Meeting.countDocuments(query);
    const totalPages = Math.ceil(totalMeetings / limit);

    res.render('meetings/list', {
      title: 'My Meetings',
      user: req.user,
      meetings,
      currentPage: page,
      totalPages,
      totalMeetings,
      error: null
    });
  } catch (error) {
    console.error('Error fetching meetings:', error);
    res.render('meetings/list', {
      title: 'My Meetings',
      user: req.user,
      meetings: [],
      currentPage: 1,
      totalPages: 1,
      totalMeetings: 0,
      error: 'Failed to load meetings'
    });
  }
});


router.get('/create', (req, res) => {
  res.render('meetings/create', {
    title: 'Schedule Meeting',
    user: req.user,
    error: null
  });
});


router.post('/create', async (req, res) => {
  try {
    const { title, description, startDate, endDate, location, meetingLink, participants } = req.body;

    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (start <= new Date()) {
      return res.render('meetings/create', {
        title: 'Schedule Meeting',
        user: req.user,
        error: 'Start date must be in the future'
      });
    }

    if (end <= start) {
      return res.render('meetings/create', {
        title: 'Schedule Meeting',
        user: req.user,
        error: 'End date must be after start date'
      });
    }


    const meeting = new Meeting({
      title: title.trim(),
      description: description?.trim(),
      startDate: start,
      endDate: end,
      location: location?.trim(),
      meetingLink: meetingLink?.trim(),
      organizer: req.user._id
    });

    
    let participantList = [];
    if (Array.isArray(participants)) {
      participantList = participants;
    } else if (typeof participants === 'string') {
      participantList = participants.split(',').map(p => p.trim()).filter(p => p);
    }

    for (const participantEmail of participantList) {
      if (participantEmail && participantEmail.includes('@')) {
     
        const existingUser = await User.findOne({ email: participantEmail });
        const participantName = existingUser ? existingUser.name : participantEmail.split('@')[0];
        meeting.addParticipant(participantEmail, participantName, existingUser?._id);
      }
    }

    await meeting.save();


    await emailService.sendMeetingInvitations(meeting);
    
    res.redirect(`/meetings/${meeting._id}?created=true`);
  } catch (error) {
    console.error('Error creating meeting:', error);
    res.render('meetings/create', {
      title: 'Schedule Meeting',
      user: req.user,
      error: 'Failed to create meeting. Please try again.'
    });
  }
});

// Dashboard statistics API
router.get('/stats', async (req, res) => {
  try {
    const userId = req.user._id;
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());

    const [total, today, thisWeek, pending] = await Promise.all([
      Meeting.countDocuments({
        $or: [
          { organizer: userId },
          { 'participants.user': userId }
        ]
      }),
      Meeting.countDocuments({
        $or: [
          { organizer: userId },
          { 'participants.user': userId }
        ],
        startDate: { $gte: startOfDay, $lt: new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000) }
      }),
      Meeting.countDocuments({
        $or: [
          { organizer: userId },
          { 'participants.user': userId }
        ],
        startDate: { $gte: startOfWeek }
      }),
      Meeting.countDocuments({
        $or: [
          { organizer: userId },
          { 'participants.user': userId }
        ],
        'participants.status': 'pending',
        startDate: { $gte: now }
      })
    ]);

    res.json({
      success: true,
      stats: { total, today, thisWeek, pending }
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch statistics' });
  }
});


router.get('/recent-activity', async (req, res) => {
  try {
    const userId = req.user._id;
    const recentMeetings = await Meeting.find({
      $or: [
        { organizer: userId },
        { 'participants.user': userId }
      ]
    })
    .sort({ updatedAt: -1 })
    .limit(5)
    .populate('organizer', 'name');

    const activities = recentMeetings.map(meeting => ({
      message: `Meeting "${meeting.title}" ${meeting.organizer._id.equals(userId) ? 'created' : 'invited to'}`,
      time: moment(meeting.createdAt).fromNow(),
      icon: 'fa-calendar-plus',
      color: 'primary'
    }));

    res.json({ success: true, activities });
  } catch (error) {
    console.error('Error fetching recent activity:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch recent activity' });
  }
});

// Analytics page with MongoDB aggregation
router.get('/analytics', async (req, res) => {
  try {
    const userId = req.user._id;
    
    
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
          // Meetings by month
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
            },
            {
              $sort: { '_id.year': 1, '_id.month': 1 }
            },
            {
              $limit: 12
            }
          ],
          // Meetings by status
          statusBreakdown: [
            {
              $group: {
                _id: '$status',
                count: { $sum: 1 }
              }
            }
          ],
          // Participation statistics
          participationStats: [
            {
              $group: {
                _id: null,
                totalMeetings: { $sum: 1 },
                organizedMeetings: {
                  $sum: {
                    $cond: [{ $eq: ['$organizer', userId] }, 1, 0]
                  }
                },
                attendedMeetings: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $ne: ['$organizer', userId] },
                          {
                            $in: [
                              'accepted',
                              {
                                $map: {
                                  input: {
                                    $filter: {
                                      input: '$participants',
                                      cond: { $eq: ['$$this.user', userId] }
                                    }
                                  },
                                  as: 'participant',
                                  in: '$$participant.status'
                                }
                              }
                            ]
                          }
                        ]
                      },
                      1,
                      0
                    ]
                  }
                },
                avgParticipants: { $avg: { $size: '$participants' } },
                totalParticipants: { $sum: { $size: '$participants' } }
              }
            }
          ],
          // Top meeting times (hour of day)
          meetingTimeDistribution: [
            {
              $group: {
                _id: { $hour: '$startDate' },
                count: { $sum: 1 }
              }
            },
            {
              $sort: { count: -1 }
            }
          ]
        }
      }
    ]);

    const analytics = analyticsData[0];

    res.render('meetings/analytics', {
      title: 'Meeting Analytics',
      user: req.user,
      analytics,
      error: null
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.render('meetings/analytics', {
      title: 'Meeting Analytics',
      user: req.user,
      analytics: null,
      error: 'Failed to load analytics data'
    });
  }
});


router.get('/:id', async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id)
      .populate('organizer', 'name email');

    if (!meeting) {
      return res.status(404).render('404', { title: 'Meeting Not Found', user: req.user });
    }

    const hasAccess = meeting.organizer._id.equals(req.user._id) || 
                     meeting.participants.some(p => p.user && p.user.equals(req.user._id));

    if (!hasAccess) {
      return res.status(403).render('error', { 
        title: 'Access Denied',
        user: req.user,
        error: 'You do not have permission to view this meeting'
      });
    }

    const isCreated = req.query.created === 'true';

    res.render('meetings/detail', {
      title: meeting.title,
      user: req.user,
      meeting,
      isCreated,
      error: null
    });
  } catch (error) {
    console.error('Error fetching meeting:', error);
    res.status(500).render('error', {
      title: 'Server Error',
      user: req.user,
      error: 'Failed to load meeting details'
    });
  }
});

router.post('/:id/respond', async (req, res) => {
  try {
    const { status } = req.body;
    const meeting = await Meeting.findById(req.params.id);

    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found' });
    }

    const participant = meeting.participants.find(p => 
      p.user && p.user.equals(req.user._id)
    );

    if (!participant) {
      return res.status(403).json({ success: false, message: 'You are not a participant in this meeting' });
    }

    participant.status = status;
    await meeting.save();

    res.json({ success: true, message: 'Response updated successfully' });
  } catch (error) {
    console.error('Error updating response:', error);
    res.status(500).json({ success: false, message: 'Failed to update response' });
  }
});

module.exports = router;
