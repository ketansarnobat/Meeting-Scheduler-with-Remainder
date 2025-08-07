

class MeetingScheduler {
  constructor() {
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.initializeComponents();
    this.setupFormValidation();
  }

  setupEventListeners() {
   
    this.setActiveNavItem();

    this.setupResponsiveTables();

    
    this.initTooltips();


    this.autoHideAlerts();

    
    this.setupMeetingResponseHandlers();

    this.setupRealTimeUpdates();
  }

  setActiveNavItem() {
    const currentPath = window.location.pathname;
    const navLinks = document.querySelectorAll('.navbar-nav .nav-link');
    
    navLinks.forEach(link => {
      const href = link.getAttribute('href');
      if (href && currentPath.includes(href)) {
        link.classList.add('active');
      }
    });
  }

  setupResponsiveTables() {
    const tables = document.querySelectorAll('.table-responsive');
    tables.forEach(table => {
      if (window.innerWidth < 768) {
        table.style.fontSize = '0.875rem';
      }
    });
  }

  initTooltips() {
    if (typeof bootstrap !== 'undefined') {
      const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
      tooltipTriggerList.map(function (tooltipTriggerEl) {
        return new bootstrap.Tooltip(tooltipTriggerEl);
      });
    }
  }

  autoHideAlerts() {
    const alerts = document.querySelectorAll('.alert:not(.alert-permanent)');
    alerts.forEach(alert => {
      setTimeout(() => {
        if (alert && alert.parentNode) {
          alert.style.transition = 'opacity 0.5s ease';
          alert.style.opacity = '0';
          setTimeout(() => {
            if (alert.parentNode) {
              alert.parentNode.removeChild(alert);
            }
          }, 500);
        }
      }, 5000);
    });
  }

  setupMeetingResponseHandlers() {
    const responseButtons = document.querySelectorAll('.meeting-response-btn');
    responseButtons.forEach(button => {
      button.addEventListener('click', this.handleMeetingResponse.bind(this));
    });
  }

  async handleMeetingResponse(event) {
    event.preventDefault();
    const button = event.target;
    const meetingId = button.dataset.meetingId;
    const status = button.dataset.status;
    const originalText = button.innerHTML;
    
   
    button.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Updating...';
    button.disabled = true;

    try {
      const response = await fetch(`/meetings/${meetingId}/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status })
      });

      const data = await response.json();

      if (data.success) {
        this.showNotification('Response updated successfully!', 'success');
        
        this.updateMeetingStatusUI(meetingId, status);
      } else {
        this.showNotification(data.message || 'Failed to update response', 'error');
      }
    } catch (error) {
      console.error('Error updating meeting response:', error);
      this.showNotification('Failed to update response. Please try again.', 'error');
    } finally {
   
      button.innerHTML = originalText;
      button.disabled = false;
    }
  }

  updateMeetingStatusUI(meetingId, status) {
    const statusBadge = document.querySelector(`[data-meeting-id="${meetingId}"] .participant-status`);
    if (statusBadge) {
      statusBadge.className = `participant-status ${status}`;
      statusBadge.textContent = status.charAt(0).toUpperCase() + status.slice(1);
    }
  }

  setupFormValidation() {
    const forms = document.querySelectorAll('.needs-validation');
    forms.forEach(form => {
      form.addEventListener('submit', this.handleFormSubmit.bind(this));
    });

    const inputs = document.querySelectorAll('.form-control');
    inputs.forEach(input => {
      input.addEventListener('blur', this.validateField.bind(this));
      input.addEventListener('input', this.clearFieldErrors.bind(this));
    });
  }

  handleFormSubmit(event) {
    const form = event.target;
    if (!form.checkValidity()) {
      event.preventDefault();
      event.stopPropagation();
    }
    form.classList.add('was-validated');
  }

  validateField(event) {
    const field = event.target;
    const fieldContainer = field.closest('.mb-3');
    
    if (!field.checkValidity()) {
      this.showFieldError(field, fieldContainer);
    } else {
      this.clearFieldError(fieldContainer);
    }
  }

  clearFieldErrors(event) {
    const field = event.target;
    const fieldContainer = field.closest('.mb-3');
    if (field.checkValidity()) {
      this.clearFieldError(fieldContainer);
    }
  }

  showFieldError(field, container) {
    this.clearFieldError(container);
    const errorDiv = document.createElement('div');
    errorDiv.className = 'invalid-feedback d-block';
    errorDiv.textContent = field.validationMessage;
    container.appendChild(errorDiv);
    field.classList.add('is-invalid');
  }

  clearFieldError(container) {
    const existingError = container.querySelector('.invalid-feedback');
    if (existingError) {
      existingError.remove();
    }
    const field = container.querySelector('.form-control');
    if (field) {
      field.classList.remove('is-invalid');
    }
  }

  initializeComponents() {
   
    this.initDateTimePickers();

   
    this.initParticipantSelector();

    
    if (window.location.pathname.includes('/analytics')) {
      this.initAnalyticsCharts();
    }

    if (window.location.pathname.includes('/calendar')) {
      this.initCalendar();
    }
  }

  initDateTimePickers() {
    const dateInputs = document.querySelectorAll('input[type="datetime-local"]');
    dateInputs.forEach(input => {
      
      const now = new Date();
      const minDate = new Date(now.getTime() - (now.getTimezoneOffset() * 60000))
        .toISOString().slice(0, 16);
      input.min = minDate;

      
      if (input.name === 'endDate') {
        const startDateInput = document.querySelector('input[name="startDate"]');
        if (startDateInput) {
          startDateInput.addEventListener('change', () => {
            input.min = startDateInput.value;
          });
        }
      }
    });
  }

  initParticipantSelector() {
    const participantInput = document.querySelector('#participants');
    if (participantInput) {
      
      let participantEmails = [];

      participantInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ',') {
          e.preventDefault();
          this.addParticipant(participantInput, participantEmails);
        }
      });

      participantInput.addEventListener('blur', () => {
        this.addParticipant(participantInput, participantEmails);
      });
    }
  }

  addParticipant(input, participantEmails) {
    const email = input.value.trim();
    if (email && this.isValidEmail(email) && !participantEmails.includes(email)) {
      participantEmails.push(email);
      this.displayParticipantChips(participantEmails, input);
      input.value = '';
    }
  }

  displayParticipantChips(emails, input) {
    let chipsContainer = document.querySelector('#participant-chips');
    if (!chipsContainer) {
      chipsContainer = document.createElement('div');
      chipsContainer.id = 'participant-chips';
      chipsContainer.className = 'mt-2';
      input.parentNode.appendChild(chipsContainer);
    }

    chipsContainer.innerHTML = emails.map(email => `
      <span class="badge bg-primary me-2 mb-2">
        ${email}
        <button type="button" class="btn-close btn-close-white ms-2" 
                onclick="this.parentElement.remove(); updateParticipantInput()">
        </button>
      </span>
    `).join('');

 
    input.value = emails.join(',');
  }

  isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  initAnalyticsCharts() {
    
    console.log('Analytics charts would be initialized here');
  }

  initCalendar() {
    
    console.log('Calendar would be initialized here');
  }

  setupRealTimeUpdates() {
  
    setInterval(() => {
      this.checkForUpdates();
    }, 5 * 60 * 1000);
  }

  async checkForUpdates() {
    try {
      const response = await fetch('/api/updates', {
        headers: {
          'Cache-Control': 'no-cache'
        }
      });
      
      if (response.ok) {
        const updates = await response.json();
        if (updates.hasUpdates) {
          this.showNotification('New updates available. Refresh to see changes.', 'info');
        }
      }
    } catch (error) {
    
      console.debug('Real-time update check failed:', error);
    }
  }

  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `alert alert-${type === 'error' ? 'danger' : type} notification`;
    notification.innerHTML = `
      <div class="d-flex align-items-center">
        <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-triangle' : 'info-circle'} me-2"></i>
        <span>${message}</span>
        <button type="button" class="btn-close ms-auto" onclick="this.parentElement.parentElement.remove()"></button>
      </div>
    `;

    document.body.appendChild(notification);

    
    setTimeout(() => {
      if (notification.parentNode) {
        notification.remove();
      }
    }, 5000);
  }


  formatDate(date) {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(date));
  }

  formatDuration(start, end) {
    const duration = new Date(end) - new Date(start);
    const hours = Math.floor(duration / (1000 * 60 * 60));
    const minutes = Math.floor((duration % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  }

  copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
      this.showNotification('Copied to clipboard!', 'success');
    }).catch(() => {
      this.showNotification('Failed to copy to clipboard', 'error');
    });
  }
}


function updateParticipantInput() {
  const chips = document.querySelectorAll('#participant-chips .badge');
  const emails = Array.from(chips).map(chip => chip.textContent.trim());
  const input = document.querySelector('#participants');
  if (input) {
    input.value = emails.join(',');
  }
}

function copyMeetingLink(link) {
  navigator.clipboard.writeText(link).then(() => {
    showNotification('Meeting link copied to clipboard!', 'success');
  }).catch(() => {
    showNotification('Failed to copy meeting link', 'error');
  });
}

function shareMeeting(meetingId) {
  const url = `${window.location.origin}/meetings/${meetingId}`;
  if (navigator.share) {
    navigator.share({
      title: 'Meeting Invitation',
      url: url
    });
  } else {
    copyToClipboard(url);
  }
}


document.addEventListener('DOMContentLoaded', () => {
  new MeetingScheduler();
});


if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then((registration) => {
        console.log('SW registered: ', registration);
      })
      .catch((registrationError) => {
        console.log('SW registration failed: ', registrationError);
      });
  });
}
