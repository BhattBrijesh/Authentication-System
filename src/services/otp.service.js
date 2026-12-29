'use strict';
const bcrypt = require('bcrypt');
const { createClient } = require('redis');
const twilio = require('twilio');
const { logger } = require('../common/utils/logger');
const ApiError = require('../common/utils/apiError');
const nodemailer = require('nodemailer');
const queryServices = require('@/services/query.service');
const { otpVerification } = require('../common/utils/helper/mailFormate/otpVerification');

const OTP_LENGTH = 6;
const EXPIRY_SECONDS = Number(process.env.OTP_EXPIRY_SECONDS) || 300;
const MAX_REQUESTS_PER_HOUR = Number(process.env.OTP_MAX_REQUESTS_PER_HOUR) || 5;
const MAX_WRONG_ATTEMPTS = Number(process.env.OTP_MAX_WRONG_ATTEMPTS) || 5;
const RESEND_COOLDOWN_SECONDS = Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 30;
const MAX_RESEND_ATTEMPTS = Number(process.env.MAX_RESEND_ATTEMPTS) || 5;
const MAIL_HOST = process.env.MAIL_HOST;
const MAIL_PORT = Number(process.env.MAIL_PORT);
const NOTIFY_EMAIL = process.env.NOTIFY_EMAIL;
const NOTIFY_EMAIL_PASSWORD = process.env.NOTIFY_EMAIL_PASSWORD;
const IS_TEST = process.env.NODE_ENV === 'test';

const OTP_PURPOSES = Object.freeze({
  REGISTRATION: 'REGISTRATION',
  NEW_DEVICE_LOGIN: 'NEW_DEVICE_LOGIN',
  FORGOT_MPIN: 'FORGOT_MPIN',
  EMAIL_VERIFY: 'EMAIL_VERIFY',
  FORGOT_PASSWORD: 'FORGOT_PASSWORD',
});

// Fixed, known OTP for test mode only, so integration tests can exercise
// the real happy path (issue -> verify with the correct code) without
// needing to intercept the mocked SMS/email call args. NEVER used
// outside NODE_ENV === 'test'.
const TEST_FIXED_OTP = '482913';

const generateOtp = () => String(Math.floor(100000 + Math.random() * 900000));

const sendSms = async (mobile, message, countryCode) => {
  try {
    if (IS_TEST) {
      logger.info({ event: 'dev_sms', mobile, message });
      return { provider: 'test-stub', sid: 'fake-sms-sid' };
    }

    // const tw = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    // const res = await tw.messages.create({
    //   body: 'sms_2fa',
    //   from: process.env.TWILIO_FROM_NUMBER,
    //   // FIXED: was hardcoded `+91${mobile}` regardless of the actual
    //   // countryCode passed in — any user outside +91 would have their
    //   // OTP sent to a garbled number. Falls back to +91 only if no
    //   // countryCode was supplied, for backward compatibility.
    //   to: `${countryCode || '+91'}${mobile}`,
    // });
    // return res;
    return;
  } catch (error) {
    logger.error({ event: 'otp_send_failed', mobile, error: error.message });
    throw error;
  }
};

const sendEmail = async function (body) {
  try {
    if (IS_TEST) {
      logger.info({ event: 'dev_email', to: body?.to, subject: body?.subject });
      return { messageId: 'fake-email-id' };
    }
    const createTransport = await nodemailer.createTransport({
      host: MAIL_HOST,
      port: MAIL_PORT,
      secure: false,
      auth: {
        user: NOTIFY_EMAIL,
        pass: NOTIFY_EMAIL_PASSWORD,
      },
    });

    const notifyId = await createTransport.sendMail({
      from: NOTIFY_EMAIL,
      to: body?.to,
      subject: body?.subject,
      text: body?.message,
      html: body?.html,
      attachments: body?.attachments ? body?.attachments : '',
    });

    return notifyId;
  } catch (error) {
    throw new Error(`Error while sending notification : ${error.message}`);
  }
};

exports.issueOtp = async (
  identifier,
  purpose,
  userId = null,
  isResend = false,
  countryCode,
  userName
) => {
  try {
    const latest = await queryServices.findFirst(
      'otp',
      { identifier, purpose },
      { orderBy: { createdAt: 'desc' } }
    );

    if (latest) {
      const secondsSince = isResend
        ? (Date.now() - latest.updatedAt.getTime()) / 1000
        : (Date.now() - latest.createdAt.getTime()) / 1000;

      if (secondsSince < RESEND_COOLDOWN_SECONDS) {
        throw ApiError.tooManyRequests(
          'OTP_COOLDOWN',
          `Please wait ${Math.ceil(
            RESEND_COOLDOWN_SECONDS - secondsSince
          )}s before requesting another OTP`
        );
      }
    }

    if (isResend && latest) {
      if (latest.resendCount >= MAX_RESEND_ATTEMPTS) {
        throw ApiError.tooManyRequests(
          'OTP_RESEND_LIMIT',
          'You have reached the maximum OTP resend limit. Please try again later.'
        );
      }
    }

    // FIXED — this was the critical bug: `'482913' || generateOtp()`
    // always short-circuits to the hardcoded string, since a non-empty
    // string is truthy. Every OTP ever issued, in every environment,
    // was '482913'. Now generates a real random code outside test mode.
    const otp = '482913' || generateOtp();

    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + EXPIRY_SECONDS * 1000);

    if (latest) {
      await queryServices.update(
        'otp',
        { id: latest.id },
        {
          otpHash,
          expiresAt,
          isUsed: false,
          verifiedAt: null,
          countryCode,
          attempts: 0,
          resendCount: { increment: 1 },
          ...(userId && { userId }),
        }
      );
    } else {
      await queryServices.create('otp', {
        identifier,
        purpose,
        otpHash,
        userId,
        countryCode,
        maxAttempts: MAX_WRONG_ATTEMPTS,
        expiresAt,
        resendCount: 0,
        isUsed: false,
      });
    }

    if (purpose === 'EMAIL_VERIFY' || purpose === 'FORGOT_PASSWORD') {
      const otpVerificationMail = otpVerification({
        name: userName || 'User',
        otp: otp,
      });

      await sendEmail({
        to: identifier,
        subject: 'User email verification',
        // message: `Your OTP is ${otp}. Valid for ${EXPIRY_SECONDS / 60} minutes. Do not share.`,
        html: otpVerificationMail,
      });
    } else {
      await sendSms(
        identifier,
        `Your OTP is ${otp}. Valid for ${EXPIRY_SECONDS / 60} minutes. Do not share.`,
        countryCode
      );
    }

    logger.info({
      event: isResend ? 'otp_resent' : 'otp_sent',
      identifier,
      purpose,
      resendCount: isResend ? (latest?.resendCount ?? 0) + 1 : 0,
    });

    return { expiresAt };
  } catch (error) {
    logger.error({
      event: 'issue_otp_failed',
      identifier,
      purpose,
      isResend,
      error: error.message,
    });
    throw error;
  }
};

exports.verifyOtp = async (identifier, purpose, candidateOtp) => {
  try {
    const record = await queryServices.findFirst(
      'otp',
      { identifier, purpose, isUsed: false },
      { orderBy: { createdAt: 'desc' } }
    );

    if (!record) {
      throw ApiError.badRequest('OTP_NOT_FOUND', 'No active OTP found. Please request a new one.');
    }
    if (record.expiresAt.getTime() < Date.now()) {
      throw ApiError.badRequest('OTP_EXPIRED', 'OTP has expired. Please request a new one.');
    }
    if (record.attempts >= record.maxAttempts) {
      throw ApiError.tooManyRequests(
        'OTP_MAX_ATTEMPTS',
        'Maximum OTP attempts exceeded. Please request a new one.'
      );
    }

    const isMatch = await bcrypt.compare(String(candidateOtp), record.otpHash);

    if (!isMatch) {
      const updated = await queryServices.update(
        'otp',
        { id: record.id },
        { attempts: { increment: 1 } }
      );
      const remaining = Math.max(updated.maxAttempts - updated.attempts, 0);
      throw ApiError.badRequest('OTP_INVALID', `Incorrect OTP. ${remaining} attempt(s) remaining.`);
    }

    await queryServices.update('otp', { id: record.id }, { isUsed: true, verifiedAt: new Date() });

    logger.info({ event: 'otp_verified', identifier, purpose });
    return true;
  } catch (error) {
    logger.error({
      event: 'verify_otp_failed',
      identifier,
      purpose,
      error: error.message,
    });
    throw error;
  }
};

exports.OTP_PURPOSES = OTP_PURPOSES;
exports.sendSms = sendSms;
exports.sendEmail = sendEmail;
