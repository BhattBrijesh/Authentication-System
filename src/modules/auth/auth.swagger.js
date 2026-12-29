/**
 * @openapi
 * /api/v1/auth/register/initiate:
 *   post:
 *     summary: Initiate user registration
 *     description: Sends an OTP to the provided mobile number to start registration.
 *     tags:
 *       - Authentication
 *
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/registerInitiate'
 *
 *     responses:
 *       200:
 *         description: OTP sent successfully
 *
 *       409:
 *         description: Account already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *
 *       429:
 *         description: OTP rate limit or cooldown exceeded
 *
 *       500:
 *         description: Internal server error
 */
/**
 * @openapi
 * /api/v1/auth/register/resend-otp:
 *   post:
 *     summary: Resend registration OTP
 *     description: Resends the OTP for user registration.
 *     tags:
 *       - Authentication
 *
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/MobileNumberRequest'
 *
 *     responses:
 *       200:
 *         description: OTP resent successfully
 *
 *       409:
 *         description: Account already exists
 *
 *       429:
 *         description: OTP resend limit or cooldown exceeded
 *
 *       500:
 *         description: Internal server error
 */

/**
 * @openapi
 * /api/v1/auth/register/verify-otp:
 *   post:
 *     summary: Verify registration OTP
 *     description: Verifies the OTP sent to the user's mobile number.
 *     tags:
 *       - Authentication
 *
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/VerifyOtpRequest'
 *
 *     responses:
 *       200:
 *         description: Mobile number verified successfully
 *
 *       400:
 *         description: Invalid or expired OTP
 *
 *       429:
 *         description: Maximum OTP attempts exceeded
 *
 *       500:
 *         description: Internal server error
 */

/**
 * @openapi
 * /api/v1/auth/register/complete:
 *   post:
 *     summary: Complete register process
 *     description: Complete register process.
 *     tags:
 *       - Authentication
 *
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/VerifyOtpRequest'
 *
 *     responses:
 *       200:
 *         description: Mobile number verified successfully
 *
 *       400:
 *         description: Invalid or expired OTP
 *
 *       429:
 *         description: Maximum OTP attempts exceeded
 *
 *       500:
 *         description: Internal server error
 */

/**
 * @openapi
 * /api/v1/auth/login:
 *   post:
 *     summary: login process
 *     description: login process.
 *     tags:
 *       - Authentication
 *
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/login'
 *
 *     responses:
 *       200:
 *         description: login successfully
 *
 *       400:
 *         description: Invalid credential to login
 *
 *       429:
 *         description: Maximum OTP attempts exceeded
 *
 *       500:
 *         description: Internal server error
 */

/**
 * @openapi
 * /api/v1/auth/logout:
 *   post:
 *     summary: logout process
 *     description: logout process description.
 *     tags:
 *       - Authentication
 *
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/logout'
 *
 *     responses:
 *       200:
 *         description: logout successfully
 *
 *       400:
 *         description: Invalid credential to logout
 *
 *       429:
 *         description: Maximum OTP attempts exceeded
 *
 *       500:
 *         description: Internal server error
 */

/**
 * @openapi
 * /api/v1/auth/create-user:
 *   post:
 *     summary: create user process
 *     description: create user process description.
 *     tags:
 *       - Authentication
 *
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/createUser'
 *
 *     responses:
 *       200:
 *         description: user created successfully
 *
 *       400:
 *         description: Invalid credential to create user
 *
 *       429:
 *         description: Maximum OTP attempts exceeded
 *
 *       500:
 *         description: Internal server error
 */

/**
 * @openapi
 * /api/v1/auth/forgot-mpin:
 *   post:
 *     summary: forgot mpin process
 *     description: forgot mpin process description.
 *     tags:
 *       - Authentication
 *
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/MobileNumberRequest'
 *
 *     responses:
 *       200:
 *         description: forgot mpin process successfully
 *
 *       400:
 *         description: Invalid credential to forget mpin
 *
 *       429:
 *         description: Maximum OTP attempts exceeded
 *
 *       500:
 *         description: Internal server error
 */

/**
 * @openapi
 * /api/v1/auth/forgot-mpin/resend-otp:
 *   post:
 *     summary: forgot mpin resend-otp process
 *     description: forgot mpin resend-otp description.
 *     tags:
 *       - Authentication
 *
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/MobileNumberRequest'
 *
 *     responses:
 *       200:
 *         description: resend otp successfully
 *
 *       400:
 *         description: Invalid credential to resend otp
 *
 *       429:
 *         description: Maximum OTP attempts exceeded
 *
 *       500:
 *         description: Internal server error
 */

/**
 * @openapi
 * /api/v1/auth/forgot-mpin/verify-otp:
 *   post:
 *     summary: forgot mpin verify-otp process
 *     description: forgot mpin verify-otp description.
 *     tags:
 *       - Authentication
 *
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/VerifyOtpRequest'
 *
 *     responses:
 *       200:
 *         description: verifed otp successfully
 *
 *       400:
 *         description: Invalid credential to verify otp
 *
 *       429:
 *         description: Maximum OTP attempts exceeded
 *
 *       500:
 *         description: Internal server error
 */
