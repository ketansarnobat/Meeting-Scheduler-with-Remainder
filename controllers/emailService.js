const nodemailer = require('nodemailer');
const cron = require('node-cron');
const Meeting = require('../models/Meeting');
const moment = require('moment');

class EmailService {
  constructor() {
    this.transporter = null;
    this.initializeTransporter();
  }

  initializeTransporter() {
    try {
      this.transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: process.env.EMAIL_PORT,
        secure: false, 
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS
        }
      });

     
      this.transporter.verify((error, success) => {
        if (error) {
          console.error('Email service connection failed:', error);
        } else {
          console.log('Email service ready');
        }
      });
    } catch (error) {
      console.error('Failed to initialize email service:', error);
    }
  }

  async sendEmail(to, subject, html, text = null) {
    if (!this.transporter) {
      console.error('Email transporter not initialized');
      return false;
    }

    try {
      const mailOptions = {
        from: {
          name: 'Meeting Scheduler',
          address: process.env.EMAIL_USER
        },
        to,
        subject,
        html,
        text: text || html.replace(/<[^>]*>/g, '') 
      };

      const result = await this.transporter.sendMail(mailOptions);
      console.log('Email sent successfully:', result.messageId);
      return true;
    } catch (error) {
      console.error('Failed to send email:', error);
      return false;
    }
  }

  generateMeetingInviteHTML(meeting, participantEmail) {
    const startTime = moment(meeting.startDate).format('LLLL');
    const endTime = moment(meeting.endDate).format('LT');
    const duration = moment.duration(moment(meeting.endDate).diff(moment(meeting.startDate)));
    const durationText = `${duration.hours()}h ${duration.minutes()}m`;

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Meeting Invitation</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #007bff; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
          .meeting-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
          .detail-row { display: flex; margin-bottom: 10px; }
          .detail-label { font-weight: bold; min-width: 120px; }
          .btn { display: inline-block; padding: 12px 24px; margin: 10px 5px; text-decoration: none; border-radius: 5px; font-weight: bold; }
          .btn-accept { background: #28a745; color: white; }
          .btn-decline { background: #dc3545; color: white; }
          .btn-tentative { background: #ffc107; color: #212529; }
          .footer { text-align: center; margin-top: 30px; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📅 Meeting Invitation</h1>
          </div>
          <div class="content">
            <h2>You're invited to: ${meeting.title}</h2>
            
            <div class="meeting-details">
              <div class="detail-row">
                <span class="detail-label">📅 Date:</span>
                <span>${moment(meeting.startDate).format('dddd, MMMM Do YYYY')}</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">🕐 Time:</span>
                <span>${moment(meeting.startDate).format('h:mm A')} - ${moment(meeting.endDate).format('h:mm A')} (${durationText})</span>
              </div>
              ${meeting.location ? `
              <div class="detail-row">
                <span class="detail-label">📍 Location:</span>
                <span>${meeting.location}</span>
              </div>
              ` : ''}
              ${meeting.meetingLink ? `
              <div class="detail-row">
                <span class="detail-label">🔗 Meeting Link:</span>
                <span><a href="${meeting.meetingLink}" style="color: #007bff;">${meeting.meetingLink}</a></span>
              </div>
              ` : ''}
              <div class="detail-row">
                <span class="detail-label">👤 Organizer:</span>
                <span>${meeting.organizer.name} (${meeting.organizer.email})</span>
              </div>
              ${meeting.description ? `
              <div class="detail-row">
                <span class="detail-label">📝 Description:</span>
                <span>${meeting.description}</span>
              </div>
              ` : ''}
            </div>

            <div style="text-align: center; margin: 30px 0;">
              <p><strong>Will you attend this meeting?</strong></p>
              <a href="${process.env.BASE_URL || 'http://localhost:3000'}/meetings/${meeting._id}/respond?status=accepted&email=${encodeURIComponent(participantEmail)}" class="btn btn-accept">✅ Accept</a>
              <a href="${process.env.BASE_URL || 'http://localhost:3000'}/meetings/${meeting._id}/respond?status=declined&email=${encodeURIComponent(participantEmail)}" class="btn btn-decline">❌ Decline</a>
            </div>

            <p>You can also view the full meeting details and manage your response by visiting: <a href="${process.env.BASE_URL || 'http://localhost:3000'}/meetings/${meeting._id}">Meeting Details</a></p>
          </div>
          <div class="footer">
            <p>This invitation was sent by Meeting Scheduler</p>
            <p>If you have any questions, please contact the organizer directly.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  generateReminderHTML(meeting, participantEmail) {
    const timeUntilMeeting = moment.duration(moment(meeting.startDate).diff(moment()));
    const timeText = timeUntilMeeting.hours() > 0 
      ? `${Math.floor(timeUntilMeeting.asHours())} hours and ${timeUntilMeeting.minutes()} minutes`
      : `${timeUntilMeeting.minutes()} minutes`;

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Meeting Reminder</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #ffc107; color: #212529; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
          .meeting-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
          .detail-row { margin-bottom: 10px; }
          .detail-label { font-weight: bold; }
          .urgent { background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0; }
          .btn { display: inline-block; padding: 12px 24px; margin: 10px 5px; background: #007bff; color: white; text-decoration: none; border-radius: 5px; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>⏰ Meeting Reminder</h1>
          </div>
          <div class="content">
            <div class="urgent">
              <h2>🚨 Upcoming Meeting in ${timeText}</h2>
              <h3>${meeting.title}</h3>
            </div>
            
            <div class="meeting-details">
              <div class="detail-row">
                <span class="detail-label">📅 Date & Time:</span><br>
                ${moment(meeting.startDate).format('dddd, MMMM Do YYYY [at] h:mm A')}
              </div>
              ${meeting.location ? `
              <div class="detail-row">
                <span class="detail-label">📍 Location:</span><br>
                ${meeting.location}
              </div>
              ` : ''}
              ${meeting.meetingLink ? `
              <div class="detail-row">
                <span class="detail-label">🔗 Join Meeting:</span><br>
                <a href="${meeting.meetingLink}" style="color: #007bff; font-weight: bold;">${meeting.meetingLink}</a>
              </div>
              ` : ''}
              <div class="detail-row">
                <span class="detail-label">👤 Organizer:</span><br>
                ${meeting.organizer.name} (${meeting.organizer.email})
              </div>
            </div>

            <div style="text-align: center; margin: 30px 0;">
              <a href="${process.env.BASE_URL || 'http://localhost:3000'}/meetings/${meeting._id}" class="btn">View Meeting Details</a>
            </div>

            <p><strong>Don't forget to join the meeting on time!</strong></p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  async sendMeetingInvitations(meeting) {
    try {
      await meeting.populate('organizer', 'name email');
      
      for (const participant of meeting.participants) {
        const subject = `Meeting Invitation: ${meeting.title}`;
        const html = this.generateMeetingInviteHTML(meeting, participant.email);
        
        await this.sendEmail(participant.email, subject, html);
      }

      // Mark invites as sent
      meeting.invitesSent = true;
      await meeting.save();
      
      console.log(`Meeting invitations sent for: ${meeting.title}`);
      return true;
    } catch (error) {
      console.error('Error sending meeting invitations:', error);
      return false;
    }
  }

  async sendMeetingReminders() {
    try {
      const now = new Date();
      const reminderTime = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours from now

      const meetingsToRemind = await Meeting.find({
        startDate: {
          $gte: now,
          $lte: reminderTime
        },
        status: 'scheduled',
        reminderSent: false
      }).populate('organizer', 'name email');

      for (const meeting of meetingsToRemind) {
        for (const participant of meeting.participants) {
          if (participant.status === 'accepted' || participant.status === 'pending') {
            const subject = `Reminder: ${meeting.title} - Tomorrow`;
            const html = this.generateReminderHTML(meeting, participant.email);
            
            await this.sendEmail(participant.email, subject, html);
          }
        }

        // Also remind the organizer
        const subject = `Reminder: Your meeting "${meeting.title}" - Tomorrow`;
        const html = this.generateReminderHTML(meeting, meeting.organizer.email);
        await this.sendEmail(meeting.organizer.email, subject, html);

        // Mark reminder as sent
        meeting.reminderSent = true;
        await meeting.save();
      }

      if (meetingsToRemind.length > 0) {
        console.log(`Sent reminders for ${meetingsToRemind.length} meetings`);
      }
    } catch (error) {
      console.error('Error sending meeting reminders:', error);
    }
  }

  startReminderService() {
    // Send reminders every hour
    cron.schedule('0 * * * *', () => {
      console.log('Running reminder service...');
      this.sendMeetingReminders();
    });

    console.log('Email reminder service started');
  }
}

module.exports = new EmailService();
