const swaggerJSDoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.3',

    info: {
      title: 'Jiffy Pay Auth Service API',
      version: '1.0.0',
      description: 'Authentication and user management APIs for Jiffy Pay',
    },

    servers: [
      {
        url: 'http://localhost:3001',
        description: 'Local development server',
      },
    ],

    tags: [
      {
        name: 'Authentication',
        description: 'Authentication and registration APIs',
      },
    ],

    components: {
      schemas: {
        ErrorResponse: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: false,
            },
            code: {
              type: 'string',
              example: 'ACCOUNT_EXISTS',
            },
            message: {
              type: 'string',
              example: 'An account with this mobile number already exists.',
            },
          },
        },

        registerInitiate: {
          type: 'object',
          required: ['mobileNumber', 'countryCode'],
          properties: {
            mobileNumber: {
              type: 'string',
              example: '7217246935',
              description: 'User mobile number',
            },
            countryCode: {
              type: 'string',
              example: '+91',
              description: 'User mobile CountryCode',
            },
          },
        },
        // forgotMpinInitiate
        // forgotMpinResendOtp
        MobileNumberRequest: {
          type: 'object',
          required: ['mobileNumber'],
          properties: {
            mobileNumber: {
              type: 'string',
              example: '7217246935',
              description: 'User mobile number',
            },
          },
        },

        // forgotMpinVerifyOtp
        // verifyEmailOtp
        VerifyOtpRequest: {
          type: 'object',
          required: ['mobileNumber', 'otp'],
          properties: {
            mobileNumber: {
              type: 'string',
              example: '7217246935',
            },
            otp: {
              type: 'string',
              example: '123456',
            },
          },
        },

        CompleteRegister: {
          type: 'object',
          required: ['fullname', 'countryCode', 'email', 'mobileNumber', 'mpin', 'role', 'source'],
          properties: {
            fullName: {
              type: 'string',
              example: 'Ram',
            },
            countryCode: {
              type: 'string',
              example: '+91',
            },
            email: {
              type: 'string',
              example: 'ram@gmail.com',
            },
            mobileNumber: {
              type: 'string',
              example: '7217246935',
            },
            mpin: {
              type: 'string',
              example: '1234',
            },
            role: {
              type: 'string',
              example: 'admin',
            },
            source: {
              type: 'string',
              example: 'WEB',
            },
          },
        },

        login: {
          type: 'object',
          required: ['source'],
          properties: {
            source: {
              type: 'string',
              example: 'WEB',
            },
          },
        },

        createUser: {
          type: 'object',
          required: ['fullName', 'mobileNumber', 'email', 'role', 'countryCode', 'tenantId'],
          properties: {
            fullName: {
              type: 'string',
              example: 'Ram',
            },
            mobileNumber: {
              type: 'string',
              example: '7217246935',
            },
            email: {
              type: 'string',
              example: 'ram@gmail.com',
            },
            role: {
              type: 'string',
              example: 'admin',
            },
            countryCode: {
              type: 'string',
              example: '+91',
            },
            tenantId: {
              type: 'string',
              example: '+91',
            },
          },
        },

        changeMpin: {
          type: 'object',
          required: ['currentMpin', 'newMin', 'userId'],
          properties: {
            currentMpin: {
              type: 'string',
              example: '1234',
            },
            newMin: {
              type: 'string',
              example: '1234',
            },
            userId: {
              type: 'number',
              example: 12,
            },
          },
        },

        forgotMpinReset: {
          type: 'object',
          required: ['resetToken', 'mpin'],
          properties: {
            resetToken: {
              type: 'string',
            },
            mpin: {
              type: 'string',
            },
          },
        },

        logout: {
          type: 'object',
          required: ['source'],
          properties: {
            source: {
              type: 'string',
            },
          },
        },

        extractRefreshToken: {
          type: 'object',
          required: ['resetToken', 'source'],
          properties: {
            resetToken: {
              type: 'string',
            },
            source: {
              type: 'string',
            },
          },
        },

        // refreshToken: {}, TODO

        checkAccountStatus: {
          type: 'object',
          required: ['email', 'mobileNumber', 'countryCode'],
          properties: {
            email: {
              type: 'string',
            },
            mobileNumber: {
              type: 'string',
            },
            countryCode: {
              type: 'string',
            },
          },
        },

        sendEmailOtp: {
          type: 'object',
          required: ['email', 'purpose', 'isResend'],
          properties: {
            email: {
              type: 'string',
            },
            purpose: {
              type: 'string',
            },
            isResend: {
              type: 'string',
            },
          },
        },

        createUserPassword: {
          type: 'object',
          required: ['email', 'password', 'resetToken'],
          properties: {
            email: {
              type: 'string',
            },
            password: {
              type: 'string',
            },
            resetToken: {
              type: 'string',
            },
          },
        },

        forgotPasswordRequest: {
          type: 'object',
          required: ['email'],
          properties: {
            email: {
              type: 'string',
            },
          },
        },

        verifyForgotPasswordOtp: {
          type: 'object',
          required: ['email', 'otp'],
          properties: {
            email: {
              type: 'string',
            },
            otp: {
              type: 'string',
            },
          },
        },

        resetPassword: {
          type: 'object',
          required: ['email', 'newPassword', 'resetToken'],
          properties: {
            email: {
              type: 'string',
            },
            newPassword: {
              type: 'string',
            },
            resetToken: {
              type: 'string',
            },
          },
        },

        changePassword: {
          type: 'object',
          required: ['currentPassword', 'newPassword', 'userId'],
          properties: {
            currentPassword: {
              type: 'string',
            },
            newPassword: {
              type: 'string',
            },
            userId: {
              type: 'number',
            },
          },
        },
      },
    },
  },

  apis: ['./src/modules/**/*.routes.js', './src/modules/**/*.swagger.js'],
};

const swaggerSpec = swaggerJSDoc(options);

module.exports = swaggerSpec;
