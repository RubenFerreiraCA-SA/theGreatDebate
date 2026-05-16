export const AnalyticsEvents = {
  APP_LOADED: 'app_loaded',

  QUESTION_STARTED: 'question_started',
  QUESTION_TYPED: 'question_typed',
  QUESTION_SUBMITTED: 'question_submitted',

  SETTINGS_CHANGED: 'settings_changed',
  SETTINGS_PANEL_TOGGLED: 'settings_panel_toggled',

  AUTH_WALL_SHOWN: 'auth_wall_shown',
  AUTH_WALL_CLOSED: 'auth_wall_closed',

  AUTH_SIGNUP_STARTED: 'auth_signup_started',
  AUTH_SIGNUP_SUCCESS: 'auth_signup_success',
  AUTH_SIGNUP_FAILED: 'auth_signup_failed',

  AUTH_LOGIN_STARTED: 'auth_login_started',
  AUTH_LOGIN_SUCCESS: 'auth_login_success',
  AUTH_LOGIN_FAILED: 'auth_login_failed',

  AUTH_GOOGLE_STARTED: 'auth_google_started',
  AUTH_GOOGLE_SUCCESS: 'auth_google_success',
  AUTH_GOOGLE_FAILED: 'auth_google_failed',

  PASSWORD_RESET_REQUESTED: 'password_reset_requested',

  DEBATE_STARTED: 'debate_started',
  DEBATE_FIRST_RESPONSE: 'debate_first_response',
  DEBATE_COMPLETED: 'debate_completed',
  DEBATE_FAILED: 'debate_failed',

  SUPPORT_CLICKED: 'support_clicked',
  SIGN_OUT: 'sign_out'
} as const;