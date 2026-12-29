const router = require('express').Router();
const authController = require('./auth.controller');
const { validator } = require('@/validators/validator');
const { detectClientChannel } = require('@/common/middleware/detectclientchannel');

const { requireAuth } = require('@/common/middleware/authentication');

/* ---------- Registration (new account) ---------- */
router.post(
  '/register/initiate',
  validator.makeValidator('registerInitiate'),
  authController.registerInitiate
);

router.post(
  '/register/resend-otp',
  validator.makeValidator('registerResendOtp'),
  authController.registerresendOtp
);

router.post(
  '/register/verify-otp',
  validator.makeValidator('registerVerifyOtp'),
  authController.registerVerifyOtp
);

router.post(
  '/register/complete',
  validator.makeValidator('createUser'),
  authController.registerComplete
);

router.post('/login', validator.makeValidator('login'), authController.login);
router.post('/logout', requireAuth, validator.makeValidator('logout'), authController.logout);

router.post('/create-user', validator.makeValidator('userCreation'), authController.createUser);

router.post(
  '/forgot-mpin',
  validator.makeValidator('forgotMpinInitiate'),
  authController.forgotMpinInitiate
);

router.post(
  '/forgot-mpin/resend-otp',
  validator.makeValidator('forgotMpinResendOtp'),
  authController.forgotMpinResendOtp
);

router.post(
  '/forgot-mpin/verify-otp',
  validator.makeValidator('forgotMpinVerifyOtp'),
  authController.forgotMpinVerifyOtp
);

router.post(
  '/reset-mpin',
  validator.makeValidator('forgotMpinReset'),
  authController.forgotMpinReset
);

router.put('/change-mpin', authController.changeMpin);
router.post('/refresh-token', authController.refreshToken);

router.post(
  '/check-account-status',
  validator.makeValidator('checkAccountStatus'),
  authController.checkAccountStatus
);

router.post(
  '/email/send-otp',
  validator.makeValidator('sendEmailOtp'),
  authController.sendEmailOtp
);

router.post(
  '/email/verify-otp',
  validator.makeValidator('verifyForgotPasswordOtp'),
  authController.verifyEmailOtp
);

router.post(
  '/email/create-password',
  validator.makeValidator('createPassword'),
  authController.createUserPassword
);

router.post(
  '/email/forgot-password',
  validator.makeValidator('forgotPasswordRequest'),
  authController.forgotPasswordRequest
);

router.post(
  '/email/verify-forgot-otp',
  validator.makeValidator('verifyForgotPasswordOtp'),
  authController.verifyForgotPasswordOtp
);

router.post(
  '/email/reset-password',
  validator.makeValidator('resetPassword'),
  authController.resetPassword
);

router.post(
  '/email/change-password',
  validator.makeValidator('changePassword'),
  authController.changePassword
);
router.post('/verify-token', authController.verifyToken);

module.exports = router;
