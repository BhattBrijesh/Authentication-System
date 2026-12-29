const queryServices = require('@/services/query.service');
const responseService = require('@/services/response.service');
const ApiError = require('@/common/utils/apiError');
const tokenService = require('@/services/jwt.service');
const { parseDuration } = require('@/common/utils/parseDuration');
const { runGuards } = require('@/common/utils/guard');
const deviceInfoService = require('@/services/device.info.service');
const SecretKeys = require('@/common/utils/hashSecret');

exports.loginService = {
  loginWithMpin: async (req, res, next) => {
    try {
      const { mobileNumber, mpin } = req.body;
      const deviceDetails = deviceInfoService.deviceInfo(req);
      const prisma = queryServices.getPrisma();

      // -----------------------------------------
      // 1. Find user by mobile number
      // -----------------------------------------
      const user = await queryServices.findFirst('user', {
        mobileNumber: mobileNumber,
        status: 'ACTIVE',
      });

      // -----------------------------------------
      // 2. Guards
      // -----------------------------------------
      if (runGuards(user, res)) return;

      if (!user.mpinHash) {
        throw ApiError.conflict('MPIN_NOT_DEFINE', 'Invalid mobile number or MPIN.');
      }

      // -----------------------------------------
      // 3. Verify MPIN
      // -----------------------------------------
      const isMpinValid = await SecretKeys.verifyHash(mpin, user.mpinHash);
      if (!isMpinValid) {
        throw ApiError.conflict('INVALID_USER_MPIN', 'Invalid mobile number or MPIN.');
      }

      if (user.mpinExpiresAt && new Date(user.mpinExpiresAt) < new Date()) {
        throw ApiError.forbidden(
          'MPIN_EXPIRED',
          'Your MPIN has expired. Please reset your MPIN to continue.'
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

      // -----------------------------------------
      // 4. Compute expiry
      // -----------------------------------------
      const refreshExpiryMs = parseDuration(process.env.JWT_REFRESH_EXPIRY || '30d');
      const refreshTokenExpiresAt = new Date(Date.now() + refreshExpiryMs);

      // -----------------------------------------
      // 5. Transaction
      // -----------------------------------------
      const { session, accessToken, refreshToken } = await prisma.$transaction(async (tx) => {
        const session = await queryServices.create(
          'userSession',
          {
            userId: user.id,
            deviceId: deviceDetails.deviceId ?? null,
            deviceType: deviceDetails.deviceType ?? 'ANDROID',
            deviceName: deviceDetails.deviceName ?? null,
            appVersion: deviceDetails.appVersion ?? null,
            osVersion: deviceDetails.osVersion ?? null,
            fcmToken: deviceDetails.fcmToken ?? null,
            ipAddress: deviceDetails.ipAddress ?? null,
            status: 'ACTIVE',
            loginAt: new Date(),
            lastActiveAt: new Date(),
          },
          {},
          tx
        );

        const { accessToken, refreshToken } = tokenService.generateTokenPair(
          user,
          session,
          permissions
        );
        const [hashedRefreshToken, hashedAccessToken] = await Promise.all([
          SecretKeys.hashSecret(refreshToken),
          SecretKeys.hashSecret(accessToken),
        ]);

        await queryServices.create(
          'authToken',
          {
            userId: user.id,
            sessionId: session.id,
            refreshTokenHash: hashedRefreshToken,
            accessTokenJti: hashedAccessToken,
            issuedAt: new Date(),
            expiresAt: refreshTokenExpiresAt,
            revokedAt: null,
            revokedReason: null,
          },
          {},
          tx
        );

        return { session, accessToken, refreshToken };
      });

      // -----------------------------------------
      // 6. Record successful login
      // -----------------------------------------
      await queryServices.update(
        'user',
        { id: user.id },
        { lastLoginAt: new Date(), lastLoginIp: req.ip }
      );

      user.role = userRole.name;

      // -----------------------------------------
      // 7. Response — refreshToken in body for APP clients
      // -----------------------------------------
      return responseService.sendSuccess(res, 200, 'Login completed', {
        user: responseService.userResponse(user),
        accessToken,
        refreshToken,
        accessTokenExpiresIn: process.env.JWT_ACCESS_EXPIRY || '15m',
        refreshTokenExpiresAt,
        permissions,
      });
    } catch (error) {
      next(error);
    }
  },

  loginWithEmail: async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const prisma = queryServices.getPrisma();

      // -----------------------------------------
      // 1. Find user by email
      // -----------------------------------------
      const user = await queryServices.findFirst('user', {
        email: email,
        status: 'ACTIVE',
      });

      if (!user) {
        throw ApiError.notFound('Account_NOT_FOUND', 'Account not found.');
      }

      if (!user.isEmailVerified) {
        throw ApiError.conflict('Email_NOT_Verified', 'Email not Verified, Please verify first.');
      }

      if (!user.password) {
        throw ApiError.conflict('PASSWORD_NOT_FOUND', 'Password not found.');
      }

      // -----------------------------------------
      // 2. Verify password
      // -----------------------------------------
      const isPasswordValid = await SecretKeys.verifyHash(password, user.password);
      if (!isPasswordValid) {
        throw ApiError.conflict('INVALID_USER_PASSWORD', 'Invalid user or password.');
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

      // -----------------------------------------
      // 3. Compute expiry
      // -----------------------------------------
      const refreshExpiryMs = parseDuration(process.env.JWT_REFRESH_EXPIRY || '30d');
      const refreshTokenExpiresAt = new Date(Date.now() + refreshExpiryMs);

      // -----------------------------------------
      // 4. Transaction
      // -----------------------------------------
      const { session, accessToken, refreshToken } = await prisma.$transaction(
        async (tx) => {
          const session = await queryServices.create(
            'userSession',
            {
              userId: user.id,
              deviceId: null,
              deviceType: 'WEB',
              deviceName: null,
              appVersion: null,
              osVersion: null,
              fcmToken: null,
              ipAddress: req.ip,
              status: 'ACTIVE',
              loginAt: new Date(),
              lastActiveAt: new Date(),
            },
            {},
            tx
          );
          const { accessToken, refreshToken } = tokenService.generateTokenPair(
            user,
            session,
            permissions
          );
          const [hashedRefreshToken, hashedAccessToken] = await Promise.all([
            SecretKeys.hashSecret(refreshToken),
            SecretKeys.hashSecret(accessToken),
          ]);

          await queryServices.create(
            'authToken',
            {
              userId: user.id,
              sessionId: session.id,
              refreshTokenHash: hashedRefreshToken,
              accessTokenJti: hashedAccessToken,
              issuedAt: new Date(),
              expiresAt: refreshTokenExpiresAt,
              revokedAt: null,
              revokedReason: null,
            },
            {},
            tx
          );

          return { session, accessToken, refreshToken };
        },
        { timeout: 10000, maxWait: 5000 }
      );

      // -----------------------------------------
      // 5. Record successful login
      // -----------------------------------------
      user.role = userRole.name;
      await queryServices.update(
        'user',
        { id: user.id },
        { lastLoginAt: new Date(), lastLoginIp: req.ip }
      );

      // -----------------------------------------
      // 6. Set cookie (httpOnly) for WEB
      // -----------------------------------------
      res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        maxAge: refreshExpiryMs,
        path: '/api/v1/auth',
      });

      // -----------------------------------------
      // 7. Response — ALSO return refreshToken in body
      //    so frontend can store it in sessionStorage
      // -----------------------------------------
      return responseService.sendSuccess(res, 200, 'Login completed', {
        user: responseService.userResponse(user),
        accessToken,
        refreshToken,
        accessTokenExpiresIn: process.env.JWT_ACCESS_EXPIRY || '15m',
        refreshTokenExpiresAt,
        permissions,
      });
    } catch (error) {
      next(error);
    }
  },
};
