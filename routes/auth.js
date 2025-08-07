const express = require('express');
const User = require('../models/User');
const { authenticateToken, generateToken, optionalAuth } = require('../middleware/auth');
const router = express.Router();

// Render login page
router.get('/login', optionalAuth, (req, res) => {
  if (req.user) {
    return res.redirect('/dashboard');
  }
  res.render('auth/login', { 
    title: 'Login',
    error: null,
    user: null
  });
});

// Render signup page
router.get('/signup', optionalAuth, (req, res) => {
  if (req.user) {
    return res.redirect('/dashboard');
  }
  res.render('auth/signup', { 
    title: 'Sign Up',
    error: null,
    user: null
  });
});

// Handle login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

 
    if (!email || !password) {
      return res.render('auth/login', {
        title: 'Login',
        error: 'Email and password are required',
        user: null
      });
    }

   
    const user = await User.findOne({ email });
    if (!user) {
      return res.render('auth/login', {
        title: 'Login',
        error: 'Invalid email or password',
        user: null
      });
    }

    
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.render('auth/login', {
        title: 'Login',
        error: 'Invalid email or password',
        user: null
      });
    }

    
    if (!user.isActive) {
      return res.render('auth/login', {
        title: 'Login',
        error: 'Your account has been deactivated. Please contact support.',
        user: null
      });
    }

 
    user.lastLogin = new Date();
    await user.save();

    // Generate token
    const token = generateToken(user._id);

    // Set cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.redirect('/dashboard');
  } catch (error) {
    console.error('Login error:', error);
    res.render('auth/login', {
      title: 'Login',
      error: 'An error occurred during login. Please try again.',
      user: null
    });
  }
});

// Handle signup
router.post('/signup', async (req, res) => {
  try {
    const { name, email, password, confirmPassword } = req.body;

    
    if (!name || !email || !password || !confirmPassword) {
      return res.render('auth/signup', {
        title: 'Sign Up',
        error: 'All fields are required',
        user: null
      });
    }

    if (password !== confirmPassword) {
      return res.render('auth/signup', {
        title: 'Sign Up',
        error: 'Passwords do not match',
        user: null
      });
    }

    if (password.length < 6) {
      return res.render('auth/signup', {
        title: 'Sign Up',
        error: 'Password must be at least 6 characters long',
        user: null
      });
    }

   
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.render('auth/signup', {
        title: 'Sign Up',
        error: 'User with this email already exists',
        user: null
      });
    }

    // Create new user
    const user = new User({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password
    });

    await user.save();

    // Generate token
    const token = generateToken(user._id);

    // Set cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    res.redirect('/dashboard');
  } catch (error) {
    console.error('Signup error:', error);
    
    let errorMessage = 'An error occurred during signup. Please try again.';
    if (error.code === 11000) {
      errorMessage = 'User with this email already exists';
    } else if (error.name === 'ValidationError') {
      errorMessage = Object.values(error.errors)[0].message;
    }

    res.render('auth/signup', {
      title: 'Sign Up',
      error: errorMessage,
      user: null
    });
  }
});


router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.redirect('/');
});

router.get('/logout', (req, res) => {
  res.clearCookie('token');
  res.redirect('/');
});

// Dashboard route
router.get('/dashboard', authenticateToken, async (req, res) => {
  try {
    const Meeting = require('../models/Meeting');
    
 
    const userMeetings = await Meeting.find({
      $or: [
        { organizer: req.user._id },
        { 'participants.user': req.user._id }
      ],
      status: 'scheduled',
      startDate: { $gte: new Date() }
    })
    .populate('organizer', 'name email')
    .sort({ startDate: 1 })
    .limit(5);

    res.render('dashboard', {
      title: 'Dashboard',
      user: req.user,
      meetings: userMeetings,
      error: null
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.render('dashboard', {
      title: 'Dashboard',
      user: req.user,
      meetings: [],
      error: 'Failed to load meetings'
    });
  }
});


router.get('/me', authenticateToken, (req, res) => {
  res.json({
    success: true,
    user: req.user
  });
});

module.exports = router;
