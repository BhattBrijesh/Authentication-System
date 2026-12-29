"use strict';";
const queryServices = require('@/services/query.service');
const otpService = require('@/services/otp.service');
const responseService = require('@/services/response.service');
const resetTokenService = require('@/services/reset-token.service');
const ApiError = require('@/common/utils/apiError');
const tokenService = require('@/services/jwt.service');
const { parseDuration } = require('@/common/utils/parseDuration');
const { runGuards } = require('@/common/utils/guard');
const deviceInfoService = require('@/services/device.info.service');
const SecretKeys = require('@/common/utils/hashSecret');
const { loginService } = require('@/modules/auth/login/auth.login.service');
const { generatePassword } = require('@/services/autopassword.service');
const { ROLES } = require('@/common/constants/constants');
const { welcomeEmailTemplate } = require('@/common/utils/helper/mailFormate/userCredential');
const { verifiedTemplate } = require('@/common/utils/helper/mailFormate/otpVerification');

const { requireAuth } = require('../../common/middleware/authentication');

const { OTP_PURPOSES } = otpService;
const MPIN_EXPIRY_DAYS = parseInt(process.env.MPIN_EXPIRY_DAYS || '90', 10);
const MPIN_HISTORY_LIMIT = parseInt(process.env.MPIN_HISTORY_LIMIT || '3', 10);
const MAX_RESEND_ATTEMPTS = Number(process.env.MAX_RESEND_ATTEMPTS) || 5;

const computeMpinExpiry = () => new Date(Date.now() + MPIN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
const assertMpinNotReused = async (userId, currentMpinHash, candidateMpin) => {
  const hashesToCheck = [currentMpinHash].filter(Boolean);

  let filters = {
    orderBy: { createdAt: 'desc' },
    take: MPIN_HISTORY_LIMIT - 1,
    select: { mpinHash: true },
  };

  if (currentMpinHash) {
    const recentHashes = await queryServices.findAll('mpinHistory', { userId }, filters);
    const recentMpins = recentHashes.map((row) => row.mpinHash);
    hashesToCheck.push(...recentMpins);
  }

  for (const oldHash of hashesToCheck) {
    const reused = await SecretKeys.verifyHash(candidateMpin, oldHash);
    if (reused) {
      throw ApiError.conflict(
        'MPIN_REUSED',
        `New MPIN cannot be the same as your last ${MPIN_HISTORY_LIMIT} MPINs.`
      );
    }
  }
};

const registerInitiate = async (req, res, next) => {
  try {
    const { mobileNumber, countryCode } = req.body;

    const existing = await queryServices.findFirst('user', { mobileNumber: mobileNumber });
    if (existing) {
      throw ApiError.conflict(
        'ACCOUNT_EXISTS',
        'An account with this mobile number already exists. Please log in instead.'
      );
    }

    const numberExist = await queryServices.findFirst('otp', {
      identifier: mobileNumber,
      purpose: OTP_PURPOSES.REGISTRATION,
    });
    if (numberExist && numberExist.resendCount >= MAX_RESEND_ATTEMPTS) {
      throw ApiError.conflict('NUMBER_BLOCKED', 'Your number is blocked please contact Admin');
    }

    const { expiresAt } = await otpService.issueOtp(
      mobileNumber,
      OTP_PURPOSES.REGISTRATION,
      null,
      false,
      countryCode,
      existing?.fullname
    );

    return responseService.sendSuccess(res, 200, 'OTP sent successfully', {
      mobileNumber,
      otpExpiresAt: expiresAt,
    });
  } catch (error) {
    next(error);
  }
};

const registerresendOtp = async (req, res, next) => {
  try {
    const { mobileNumber } = req.body;

    // Check whether account already exists
    const existing = await queryServices.findFirst('user', { mobileNumber: mobileNumber });

    if (existing) {
      throw ApiError.conflict(
        'ACCOUNT_EXISTS',
        'An account with this mobile number already exists. Please log in instead.'
      );
    }

    // Issue resend OTP
    const { expiresAt } = await otpService.issueOtp(
      mobileNumber,
      OTP_PURPOSES.REGISTRATION,
      null,
      true,
      null,
      existing?.fullname
    );

    //  const verifiedEmail = verifiedTemplate(name: )

    return responseService.sendSuccess(res, 200, 'OTP resent successfully', {
      mobileNumber,
      otpExpiresAt: expiresAt,
    });
  } catch (error) {
    next(error);
  }
};

const registerVerifyOtp = async (req, res, next) => {
  try {
    const { mobileNumber, otp } = req.body;
    await otpService.verifyOtp(mobileNumber, OTP_PURPOSES.REGISTRATION, otp);
    return responseService.sendSuccess(res, 200, 'Mobile number verified', {});
  } catch (error) {
    next(error);
  }
};

const registerComplete = async (req, res, next) => {
  try {
    const { fullname, countryCode, email, mobileNumber, mpin, role, source } = req.body;
    const deviceDetails = deviceInfoService.deviceInfo(req);
    let hashPassword = null;
    let mpinHash = null;
    let lastLoginAt = null;
    let mpinSetAt = null;
    let password = null;
    const prisma = queryServices.getPrisma();

    // -----------------------------------------
    // 1. Find registration user
    // -----------------------------------------
    let query = { mobileNumber: mobileNumber };

    const verifyMobileNumber = await queryServices.findFirst('otp', { identifier: mobileNumber });

    if (!verifyMobileNumber || !verifyMobileNumber.verifiedAt) {
      throw ApiError.conflict('MOBILE_NUMBER_NOT_VERIFY', 'Mobile number is not verified.');
    }

    if (verifyMobileNumber && new Date(verifyMobileNumber.expiresAt) < new Date()) {
      throw ApiError.conflict(
        'SESSION_EXPIRED',
        'Your session has expired. Please request a new one.'
      );
    }

    if (verifyMobileNumber.countryCode !== countryCode) {
      throw ApiError.conflict('COUNTRY_CODE_INVALID', 'Country code is invalid.');
    }

    // first; this check would then become { countryCode, mobileNumber }.
    const existingUser = await queryServices.findFirst('user', query);
    if (existingUser) {
      throw ApiError.conflict(
        'MOBILE_NUMBER_IN_USE',
        'An account with this mobile number already exists.'
      );
    }

    // -----------------------------------------
    // 2. Check email uniqueness
    // -----------------------------------------
    if (email) {
      query = { email: email };
      const existingEmail = await queryServices.findFirst('user', query);
      if (existingEmail) {
        throw ApiError.conflict(
          'EMAIL_IN_USE',
          'This email is already registered to another account.'
        );
      }
    }

    // -----------------------------------------
    // 3. Resolve the default role — User.roleId is required
    // -----------------------------------------
    const defaultRole = await queryServices.findFirst('role', { name: role.toUpperCase() });
    if (!defaultRole) {
      throw new Error('Default role "NORMAL" is not configured in the roles table.');
    }
    // user permission base on there role
    const allPermission = await prisma.rolePermissionsApplication.findMany({
      where: {
        roleId: defaultRole.id,
      },
      include: {
        permissions: {
          select: {
            module: true,
            action: true,
          },
        },
      },
    });

    let permissions = null;
    if (allPermission) {
      permissions = allPermission.map((item) => item.permissions);
    }

    // -----------------------------------------
    // 4. Hash MPIN or password
    // -----------------------------------------

    if (role.toUpperCase() !== ROLES.USER) {
      password = generatePassword();
      hashPassword = await SecretKeys.hashSecret(password);
    } else {
      mpinHash = await SecretKeys.hashSecret(mpin);
      lastLoginAt = new Date();
      mpinSetAt = new Date();
    }
    // -----------------------------------------
    // 5. Compute expiry ONCE — reused for the DB row and the response so
    //    they can't drift apart (previously called twice, ms apart)
    // -----------------------------------------
    const refreshExpiryMs = parseDuration(process.env.JWT_REFRESH_EXPIRY || '30d');
    const refreshTokenExpiresAt = new Date(Date.now() + refreshExpiryMs);

    // -----------------------------------------
    // 6. Transaction — user + session + token created atomically.
    // -----------------------------------------

    const { createUser, session } = await prisma.$transaction(
      async (tx) => {
        const createUser = await queryServices.create(
          'user',
          {
            mobileNumber: mobileNumber,
            countryCode: countryCode ?? null,
            fullname: fullname ?? null,
            email: email ?? null,
            mpinHash: mpinHash,
            mpinExpiresAt: computeMpinExpiry(),
            lastLoginAt: lastLoginAt,
            mpinSetAt: mpinSetAt,
            isMobileVerified: true,
            roleId: defaultRole.id,
            password: hashPassword,
          },
          {},
          tx
        );

        const session = await queryServices.create(
          'userSession',
          {
            userId: createUser.id,
            // source-aware, matching loginWithEmail's WEB session shape
            deviceId: source === 'WEB' ? null : (deviceDetails.deviceId ?? null),
            deviceType: source === 'WEB' ? 'WEB' : (deviceDetails.deviceType ?? 'ANDROID'),
            deviceName: source === 'WEB' ? null : (deviceDetails.deviceName ?? null),
            appVersion: source === 'WEB' ? null : (deviceDetails.appVersion ?? null),
            osVersion: source === 'WEB' ? null : (deviceDetails.osVersion ?? null),
            fcmToken: source === 'WEB' ? null : (deviceDetails.fcmToken ?? null),
            ipAddress: source === 'WEB' ? null : (deviceDetails.ipAddress ?? null),
            status: 'ACTIVE',
            loginAt: new Date(),
            lastActiveAt: new Date(),
          },
          {},
          tx
        );

        return { createUser, session };
      },
      { timeout: 10000, maxWait: 5000 }
    );

    createUser.role = defaultRole.name;

    const { accessToken, refreshToken } = tokenService.generateTokenPair(
      createUser,
      session,
      permissions
    );

    const hashedRefreshToken = await SecretKeys.hashSecret(refreshToken);
    const hashedAccessToken = await SecretKeys.hashSecret(accessToken);

    await queryServices.create('authToken', {
      userId: createUser.id,
      sessionId: session.id,
      refreshTokenHash: hashedRefreshToken,
      accessTokenJti: hashedAccessToken,
      issuedAt: new Date(),
      expiresAt: refreshTokenExpiresAt,
      revokedAt: null,
      revokedReason: null,
    });

    // -----------------------------------------
    // 7. Record successful login (outside the transaction — non-critical,
    //    shouldn't roll back registration if this write fails)
    // -----------------------------------------
    await queryServices.update(
      'user',
      { id: createUser.id },
      { lastLoginAt: new Date(), lastLoginIp: req.ip }
    );

    // -----------------------------------------
    // 8. Set refresh-token cookie for WEB — mirrors loginWithEmail.
    //    App clients keep getting it in the JSON body only, same as loginWithMpin.
    // -----------------------------------------
    if (source === 'WEB') {
      res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: refreshExpiryMs,
        path: '/api/v1/auth',
      });
    }

    // -----------------------------------------
    // 9. Send welcome email with autogenerated password
    // -----------------------------------------

    if (role.toUpperCase() !== ROLES.USER) {
      const welcomeEmail = welcomeEmailTemplate({ name: createUser.fullname, email, password });

      await otpService.sendEmail({
        to: email,
        subject: `welcome ${createUser.fullname} to the AuthSystem`,
        html: welcomeEmail,
      });
    }

    // -----------------------------------------
    // 10. Response — mpinHash (and lockout counters) stripped
    // -----------------------------------------
    return responseService.sendSuccess(res, 201, 'Registration completed', {
      user: responseService.userResponse(createUser),
      accessToken,
      refreshToken,
      accessTokenExpiresIn: process.env.JWT_ACCESS_EXPIRY || '15m',
      refreshTokenExpiresAt,
    });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { source } = req.body;

    if (source === 'APP' && req.body.mobileNumber && req.body.mpin) {
      return loginService.loginWithMpin(req, res, next);
    }

    if (source === 'WEB' && req.body.email && req.body.password) {
      return loginService.loginWithEmail(req, res, next);
    }
    // Shouldn't reach here if the schema validated correctly — defensive fallback.
    return next(
      ApiError.badRequest(
        'INVALID_LOGIN_PAYLOAD',
        'Provide either mobileNumber+mpin or email+password.'
      )
    );
  } catch (error) {
    next(error);
  }
};

const createUser = async (req, res, next) => {
  try {
    const { fullname, mobileNumber, email, role, countryCode, tenantId } = req.body;

    const existUser = await queryServices.findFirst('user', { email: email });

    if (existUser) {
      throw ApiError.conflict('USER_EXIST', 'User already exist with this email.');
    }

    const temporaryPassword = generatePassword();

    const hashPassword = await SecretKeys.hashSecret(temporaryPassword);

    const usersRole = await queryServices.findFirst('role', { name: role.toUpperCase() });

    const data = {
      fullname,
      mobileNumber,
      email,
      roleId: usersRole.id,
      countryCode,
      password: hashPassword,
      tenantId,
    };
    // Create user
    const user = await queryServices.create('user', data, {});

    // Send email/notification
    const welcomeEmail = welcomeEmailTemplate({
      name: fullname,
      email,
      password: temporaryPassword,
    });

    await otpService.sendEmail({
      to: email,
      subject: `welcome ${fullname || 'User'} to the Zyenvero`,
      html: welcomeEmail,
    });

    return res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: responseService.userResponse(user),
    });
  } catch (error) {
    next(error);
  }
};

const changeMpin = async (req, res, next) => {
  try {
    // const { id: userId } = req.user; // populated by auth middleware from accessToken
    const { currentMpin, newMpin, userId } = req.body;

    // NOTE: assumes queryServices.findById(userId) exists.
    const user = await queryServices.findFirst('user', { id: userId });

    if (!user) {
      throw ApiError.notFound('ACCOUNT_NOT_FOUND', 'Account not found.');
    }

    if (!user.mpinHash) {
      throw ApiError.conflict(
        'MPIN_NOT_SET',
        'MPIN not set for this account. Please complete registration first.'
      );
    }

    const isCurrentValid = await SecretKeys.verifyHash(currentMpin, user.mpinHash);
    if (!isCurrentValid) {
      throw ApiError.unauthorized('INVALID_CURRENT_MPIN', 'Current MPIN is incorrect.');
    }

    if (newMpin === currentMpin) {
      throw ApiError.conflict('MPIN_UNCHANGED', 'New MPIN cannot be the same as current MPIN.');
    }

    await assertMpinNotReused(userId, user.mpinHash, newMpin);

    const newMpinHash = await SecretKeys.hashSecret(newMpin);

    // NOTE: assumes queryServices.rotateMpin(userId, { previousMpinHash, newMpinHash,
    // mpinExpiresAt }) exists — see note at bottom of file for the contract.
    await queryServices.rotateMpin(userId, {
      previousMpinHash: user.mpinHash,
      newMpinHash,
      mpinExpiresAt: computeMpinExpiry(),
    });

    return responseService.sendSuccess(
      res,
      200,
      'MPIN changed successfully. Please login again.',
      {}
    );
  } catch (error) {
    next(error);
  }
};

const forgotMpinInitiate = async (req, res, next) => {
  try {
    const { mobileNumber } = req.body;
    const user = await queryServices.findFirst('user', { mobileNumber: mobileNumber });
    if (!user) {
      throw ApiError.notFound('ACCOUNT_NOT_FOUND', 'No account found with this mobile number.');
    }
    const { expiresAt } = await otpService.issueOtp(
      mobileNumber,
      OTP_PURPOSES.FORGOT_MPIN,
      user.id,
      false,
      null,
      user?.fullname
    );

    return responseService.sendSuccess(res, 200, 'OTP sent successfully', {
      mobileNumber,
      otpExpiresAt: expiresAt,
    });
  } catch (error) {
    next(error);
  }
};

const forgotMpinResendOtp = async (req, res, next) => {
  try {
    const { mobileNumber } = req.body;

    const user = await queryServices.findFirst('user', { mobileNumber: mobileNumber });

    if (!user) {
      throw ApiError.notFound('ACCOUNT_NOT_FOUND', 'No account found with this mobile number.');
    }

    const { expiresAt } = await otpService.issueOtp(
      mobileNumber,
      OTP_PURPOSES.FORGOT_MPIN,
      user.id,
      true,
      null,
      user?.fullname
    );

    return responseService.sendSuccess(res, 200, 'OTP resent successfully', {
      mobileNumber,
      otpExpiresAt: expiresAt,
    });
  } catch (error) {
    next(error);
  }
};

const forgotMpinVerifyOtp = async (req, res, next) => {
  try {
    const { mobileNumber, otp } = req.body;
    // 1. Find user
    const user = await queryServices.findFirst('user', { mobileNumber: mobileNumber });

    if (!user) {
      throw ApiError.notFound('ACCOUNT_NOT_FOUND', 'No account found with this mobile number.');
    }
    // 2. Verify OTP
    await otpService.verifyOtp(mobileNumber, OTP_PURPOSES.FORGOT_MPIN, otp);
    const resetToken = await resetTokenService.issueResetToken(user.id, OTP_PURPOSES.FORGOT_MPIN);

    return responseService.sendSuccess(res, 200, 'OTP verified successfully', {
      resetToken,
    });
  } catch (error) {
    next(error);
  }
};
const forgotMpinReset = async (req, res, next) => {
  try {
    const { resetToken, mpin } = req.body;

    // Consume (get + delete) up front, so a second concurrent
    // request with the same token gets null and is rejected —
    // instead of both requests racing past a read-only verify().
    const userId = await resetTokenService.consumeResetToken(resetToken);

    if (!userId) {
      throw ApiError.unauthorized(
        'INVALID_RESET_TOKEN',
        'MPIN reset session is invalid or expired.'
      );
    }

    const existingUser = await queryServices.findFirst('user', { id: userId });

    await assertMpinNotReused(userId, existingUser?.mpinHash ?? null, mpin);
    const mpinHash = await SecretKeys.hashSecret(mpin);

    await queryServices.rotateMpin(userId, {
      previousMpinHash: existingUser?.mpinHash ?? null,
      newMpinHash: mpinHash,
      mpinExpiresAt: computeMpinExpiry(),
    });

    return responseService.sendSuccess(res, 200, 'MPIN reset successfully', {});
  } catch (error) {
    next(error);
  }
};
const logout = async (req, res, next) => {
  try {
    // ── 1. Identity MUST come from the authenticated request, never the body ──
    // req.user is expected to be set by your auth middleware after verifying
    // the access token — if this route isn't behind that middleware, this
    // is where that needs to be fixed, not here.

    const user = req.user;
    if (!user?.id) {
      throw ApiError.unauthorized('UNAUTHENTICATED', 'Authentication required.');
    }

    // ── 2. Determine source. WEB logs out by sessionId, APP by deviceId. ──
    const { source } = req.body;
    const deviceDetails = deviceInfoService.deviceInfo(req);

    // ── 3. Find the session for this user ──
    //    Prefer sessionId from the access token (works for both WEB and APP).
    //    Fall back to deviceId only if sessionId isn't available.
    const sessionWhere = { userId: user.id };
    if (user.sessionId) {
      sessionWhere.id = user.sessionId;
    } else if (deviceDetails.deviceId) {
      sessionWhere.deviceId = deviceDetails.deviceId;
    } else {
      throw ApiError.badRequest('SESSION_ID_MISSING', 'Cannot identify which session to log out.');
    }

    const sessionDetail = await queryServices.findFirst('userSession', sessionWhere);
    if (!sessionDetail) {
      // Already logged out — treat as success so the client can clean up.
      return responseService.sendSuccess(res, 200, 'User logged out successfully', {});
    }

    const refreshTokenRow = await queryServices.findFirst('authToken', {
      sessionId: sessionDetail.id,
    });

    // ── 4. Revoke session + token ──
    const revokeTasks = [
      queryServices.update('userSession', { id: sessionDetail.id }, { status: 'REVOKED' }),
    ];

    if (refreshTokenRow) {
      revokeTasks.push(
        queryServices.update(
          'authToken',
          { id: refreshTokenRow.id },
          {
            revokedAt: new Date(),
            revokedReason: 'User logged out',
            revoked: true,
          }
        )
      );
    }

    await Promise.all(revokeTasks);

    tokenService.revokeSession(sessionDetail.id);

    // ── 5. Clear refresh cookie for WEB ──
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/api/v1/auth',
    });

    return responseService.sendSuccess(res, 200, 'User logged out successfully', {});
  } catch (error) {
    next(error);
  }
};

const extractRefreshToken = (req) => {
  const { source, refreshToken: bodyRefreshToken } = req.body;

  if (source === 'WEB') {
    return {
      reqRefreshToken: req.cookies?.refreshToken ?? bodyRefreshToken ?? null,
      source: 'WEB',
    };
  }

  if (source === 'APP') {
    return { reqRefreshToken: bodyRefreshToken ?? null, source: 'APP' };
  }

  // Fallback
  if (req.cookies?.refreshToken) {
    return { reqRefreshToken: req.cookies.refreshToken, source: 'WEB' };
  }
  if (bodyRefreshToken) {
    return { reqRefreshToken: bodyRefreshToken, source: 'WEB' };
  }
  return { reqRefreshToken: null, source: 'APP' };
};

const refreshToken = async (req, res, next) => {
  try {
    const prisma = queryServices.getPrisma(); // 👈 FIX: was undefined before
    const { reqRefreshToken, source } = extractRefreshToken(req);

    if (!reqRefreshToken) {
      throw ApiError.unauthorized('REFRESH_TOKEN_MISSING', 'Refresh token is required.');
    }

    let decoded;
    try {
      decoded = tokenService.verifyRefreshToken(reqRefreshToken);
    } catch (err) {
      throw ApiError.unauthorized('INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired.');
    }

    const { userId, sessionId } = decoded ?? {};
    if (!userId || !sessionId) {
      throw ApiError.unauthorized('INVALID_REFRESH_TOKEN', 'Refresh token payload is malformed.');
    }

    const user = await queryServices.findFirst('user', { id: userId, status: 'ACTIVE' });
    if (!user) {
      throw ApiError.unauthorized('INVALID_REFRESH_TOKEN', 'User not found or inactive.');
    }

    const tokens = await queryServices.findFirst('authToken', {
      userId,
      sessionId,
      revoked: false,
    });

    if (!tokens) {
      throw ApiError.unauthorized(
        'INVALID_REFRESH_TOKEN',
        'Invalid refresh token. Please log in again.'
      );
    }

    if (tokens.expiresAt && new Date(tokens.expiresAt) < new Date()) {
      throw ApiError.unauthorized(
        'INVALID_REFRESH_TOKEN',
        'Refresh token is no longer valid. Please log in again.'
      );
    }

    const isMatch = await SecretKeys.verifyHash(reqRefreshToken, tokens.refreshTokenHash);
    if (!isMatch) {
      throw ApiError.unauthorized(
        'INVALID_REFRESH_TOKEN',
        'Invalid refresh token. Please log in again.'
      );
    }

    const userRole = await queryServices.findFirst('role', { id: user.roleId });
    if (!userRole) {
      throw ApiError.conflict('USER_ROLE_NOT_EXIST', 'User role does not exist.');
    }
    user.role = userRole.name;

    const allPermission = await prisma.rolePermissionsApplication.findMany({
      where: { roleId: user.roleId },
      include: {
        permissions: { select: { module: true, action: true } },
      },
    });

    let permissions = null;
    if (allPermission) {
      permissions = allPermission.map((item) => item.permissions);
    }

    const refreshExpiryMs = parseDuration(process.env.JWT_REFRESH_EXPIRY || '30d');
    const newRefreshTokenExpiresAt = new Date(Date.now() + refreshExpiryMs);

    const { accessToken, refreshToken: newRefreshToken } = tokenService.generateTokenPair(
      user,
      { id: sessionId },
      permissions
    );

    const [hashedRefreshToken, hashedAccessToken] = await Promise.all([
      SecretKeys.hashSecret(newRefreshToken),
      SecretKeys.hashSecret(accessToken),
    ]);

    await queryServices.update(
      'authToken',
      { id: tokens.id },
      {
        refreshTokenHash: hashedRefreshToken,
        accessTokenJti: hashedAccessToken,
        issuedAt: new Date(),
        expiresAt: newRefreshTokenExpiresAt,
      },
      {}
    );

    await queryServices.update(
      'userSession',
      { id: tokens.sessionId },
      { lastActiveAt: new Date() },
      {}
    );

    if (source === 'WEB') {
      res.cookie('refreshToken', newRefreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: refreshExpiryMs,
        path: '/api/v1/auth',
      });

      return responseService.sendSuccess(res, 200, 'Token refreshed', {
        accessToken,
        refreshToken: newRefreshToken,
        accessTokenExpiresIn: process.env.JWT_ACCESS_EXPIRY || '15m',
        refreshTokenExpiresAt: newRefreshTokenExpiresAt,
        permissions,
        user: responseService?.userResponse(user),
      });
    }

    return responseService.sendSuccess(res, 200, 'Token refreshed', {
      accessToken,
      refreshToken: newRefreshToken,
      accessTokenExpiresIn: process.env.JWT_ACCESS_EXPIRY || '15m',
      refreshTokenExpiresAt: newRefreshTokenExpiresAt,
    });
  } catch (error) {
    next(error);
  }
};

const checkAccountStatus = async (req, res, next) => {
  try {
    const { email, mobileNumber, countryCode } = req.body;

    if (!email && !mobileNumber) {
      throw ApiError.badRequest(
        'IDENTIFIER_REQUIRED',
        'Provide either an email or a mobileNumber to check.'
      );
    }

    // --------------------------------------------------
    // 2. Find account
    // --------------------------------------------------

    const where = mobileNumber
      ? {
          mobileNumber,
        }
      : {
          email,
        };

    const user = await queryServices.findFirst('user', where);

    // --------------------------------------------------
    // 3. Account not found
    // --------------------------------------------------

    if (!user) {
      throw ApiError.notFound('ACCOUNT_NOT_FOUND', 'No account found for the given identifier.');
    }

    if (mobileNumber) {
      if (user.countryCode !== countryCode) {
        throw ApiError.conflict('COUNTRY_CODE_INVALID', 'Country code is invalid.');
      }

      return responseService.sendSuccess(res, 200, 'Status fetched successfully', {
        source: 'mobile',
        isMobileVerified: !!user.isMobileVerified,
        isMpinCreated: !!user.mpinHash,
      });
    }

    return responseService.sendSuccess(res, 200, 'Status fetched successfully', {
      source: 'email',
      isEmailVerified: !!user.isEmailVerified,
      isPasswordCreated: !!user.password,
    });
  } catch (error) {
    next(error);
  }
};

const sendEmailOtp = async (req, res, next) => {
  try {
    const { email, purpose, isResend } = req.body;

    const existingUser = await queryServices.findFirst('user', { email });
    if (!existingUser) {
      throw ApiError.conflict('EMAIL_NOT_FOUND', 'This email is not registered in any account.');
    }

    const { expiresAt } = await otpService.issueOtp(
      email,
      purpose,
      existingUser.id,
      isResend,
      null,
      existingUser?.fullname
    );

    return responseService.sendSuccess(res, 200, 'OTP sent successfully', {
      email,
      otpExpiresAt: expiresAt,
    });
  } catch (error) {
    next(error);
  }
};

const verifyEmailOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    await otpService.verifyOtp(email, OTP_PURPOSES.EMAIL_VERIFY, otp);

    const user = await queryServices.findFirst('user', { email: email });
    if (!user) {
      throw ApiError.notFound('Account_NOT_FOUND', 'Account not found.');
    }

    await queryServices.update('user', { id: user.id }, { isEmailVerified: true });

    const resetToken = await resetTokenService.issueResetToken(email, OTP_PURPOSES.EMAIL_VERIFY);
    return responseService.sendSuccess(res, 200, 'Email verified', { resetToken });
  } catch (error) {
    next(error);
  }
};

const createUserPassword = async (req, res, next) => {
  try {
    const { email, password, resetToken } = req.body;

    // --------------------------------------------------
    // 1. Consume reset token
    // --------------------------------------------------

    const userEmail = await resetTokenService.consumeResetToken(resetToken);

    // --------------------------------------------------
    // 2. Invalid / expired / already consumed token
    // --------------------------------------------------

    if (!userEmail) {
      throw ApiError.unauthorized('INVALID_RESET_TOKEN', 'Reset token is invalid or expired.');
    }

    // --------------------------------------------------
    // 3. Verify token belongs to requested email
    // --------------------------------------------------

    if (email !== userEmail) {
      throw ApiError.conflict('EMAIL_MISMATCH', 'Email does not match the verified email.');
    }

    // --------------------------------------------------
    // 4. Find user
    // --------------------------------------------------

    const user = await queryServices.findFirst('user', {
      email,
    });

    if (!user) {
      throw ApiError.notFound('ACCOUNT_NOT_FOUND', 'Account does not exist.');
    }

    // --------------------------------------------------
    // 5. Password already exists
    // --------------------------------------------------

    if (user.password) {
      throw ApiError.conflict('PASSWORD_ALREADY_SET', 'Password has already been created.');
    }

    // --------------------------------------------------
    // 6. Hash password
    // --------------------------------------------------

    const passwordHash = await SecretKeys.hashSecret(password);

    // --------------------------------------------------
    // 7. Update password
    // --------------------------------------------------

    await queryServices.update(
      'user',
      {
        id: user.id,
      },
      {
        password: passwordHash,
      }
    );

    // --------------------------------------------------
    // 8. Response
    // --------------------------------------------------

    return responseService.sendSuccess(res, 201, 'Password created successfully', {
      email: user.email,
    });
  } catch (error) {
    next(error);
  }
};

const forgotPasswordRequest = async (req, res, next) => {
  try {
    const { email } = req.body;

    const existingUser = await queryServices.findFirst('user', { email });
    if (!existingUser) {
      throw ApiError.conflict('EMAIL_NOT_FOUND', 'This email is not registered in any account.');
    }

    if (!existingUser.password) {
      // No password exists yet — this isn't a "forgot" case, it's "never created"
      throw ApiError.conflict(
        'PASSWORD_NOT_CREATED',
        'No password set for this account. Please create one instead.'
      );
    }

    const { expiresAt } = await otpService.issueOtp(
      email,
      OTP_PURPOSES.FORGOT_PASSWORD,
      existingUser.id,
      false,
      null,
      existingUser?.fullname
    );

    return responseService.sendSuccess(res, 200, 'OTP sent successfully', {
      email,
      otpExpiresAt: expiresAt,
    });
  } catch (error) {
    next(error);
  }
};

const verifyForgotPasswordOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    await otpService.verifyOtp(email, OTP_PURPOSES.FORGOT_PASSWORD, otp);

    const resetToken = await resetTokenService.issueResetToken(email, OTP_PURPOSES.FORGOT_PASSWORD);

    return responseService.sendSuccess(res, 200, 'OTP verified', { resetToken });
  } catch (error) {
    next(error);
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const { email, newPassword, resetToken } = req.body;

    // --------------------------------------------------
    // 1. Consume reset token
    // --------------------------------------------------

    const userEmail = await resetTokenService.consumeResetToken(resetToken);

    // --------------------------------------------------
    // 2. Invalid / expired / consumed token
    // --------------------------------------------------

    if (!userEmail) {
      throw ApiError.unauthorized('INVALID_RESET_TOKEN', 'Reset token is invalid or expired.');
    }

    // --------------------------------------------------
    // 3. Verify email against token
    // --------------------------------------------------

    if (email !== userEmail) {
      throw ApiError.conflict('EMAIL_MISMATCH', 'Email does not match the verified email.');
    }

    // --------------------------------------------------
    // 4. Find user
    // --------------------------------------------------

    const user = await queryServices.findFirst('user', {
      email,
    });

    if (!user) {
      throw ApiError.conflict('EMAIL_NOT_FOUND', 'Email does not exist.');
    }

    const isPasswordMatch = await SecretKeys.verifyHash(newPassword, user.password);

    if (isPasswordMatch) {
      throw ApiError.conflict('SAME_RESET_PASSWORD', 'Reset password is same as old password.');
    }

    // --------------------------------------------------
    // 5. Hash new password
    // --------------------------------------------------

    const passwordHash = await SecretKeys.hashSecret(newPassword);

    // --------------------------------------------------
    // 6. Update password
    // --------------------------------------------------

    await queryServices.update(
      'user',
      {
        id: user.id,
      },
      {
        password: passwordHash,
      }
    );

    // --------------------------------------------------
    // 7. Response
    // --------------------------------------------------

    return responseService.sendSuccess(res, 200, 'Password reset successfully', {
      email: user.email,
    });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    // Assumes an auth middleware has already set req.user (e.g. from JWT)
    const { currentPassword, newPassword, userId } = req.body;

    const existingUser = await queryServices.findFirst('user', { id: userId });
    if (!existingUser) {
      throw ApiError.conflict('EMAIL_NOT_FOUND', 'User account not found.');
    }
    if (!existingUser.password) {
      throw ApiError.conflict(
        'PASSWORD_NOT_CREATED',
        'No password set for this account. Please create one instead.'
      );
    }

    const isMatch = await SecretKeys.verifyHash(currentPassword, existingUser.password);
    if (!isMatch) {
      throw ApiError.unauthorized('INVALID_CURRENT_PASSWORD', 'Current password is incorrect.');
    }

    if (currentPassword === newPassword) {
      throw ApiError.conflict(
        'SAME_PASSWORD',
        'New password must be different from the current password.'
      );
    }

    const hashedPassword = await SecretKeys.hashSecret(newPassword);

    const user = await queryServices.update(
      'user',
      { id: existingUser.id },
      { password: hashedPassword }
    );

    // TODO: invalidate other active sessions/refresh tokens for security

    return responseService.sendSuccess(res, 200, 'Password changed successfully', {
      user: responseService.userResponse(user),
    });
  } catch (error) {
    next(error);
  }
};

const verifyToken = async (req, res, next) => {
  try {
    const customNext = (err) => {
      if (err) return next(err);
      return responseService.sendSuccess(res, 200, '', {
        user: req.user,
      });
    };
    requireAuth(req, res, customNext);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  registerInitiate,
  registerresendOtp,
  registerVerifyOtp,
  registerComplete,
  login,
  createUser,
  changeMpin,
  logout,
  createUserPassword,
  forgotMpinInitiate,
  forgotMpinResendOtp,
  forgotMpinVerifyOtp,
  forgotMpinReset,
  refreshToken,
  checkAccountStatus,
  sendEmailOtp,
  verifyEmailOtp,
  forgotPasswordRequest,
  verifyForgotPasswordOtp,
  resetPassword,
  changePassword,
  verifyToken,
};
