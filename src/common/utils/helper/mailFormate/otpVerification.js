// otpVerification.js ---

const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const otpVerification = ({ name, otp }) => {
  const otpBoxes = String(otp)
    .split('')
    .map(
      (d) => `
                          <td class="otp-cell" align="center" valign="middle">
                            <div
                              class="otp-digit"
                              style="
                                background: #e6f2ff;
                                border: 1px solid #cfe5ff;
                                color: #09245c;
                                font-weight: 700;
                                text-align: center;
                              "
                            >${escapeHtml(d)}</div>
                          </td>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AuthSystem - Email Verification Code</title>
 
    <style>
      /*
        No !important needed:
        1. Every responsive property lives ONLY here (never inline),
           so there is no inline style to fight against.
        2. Base rules come first, media queries come after with the
           same selector, so the later rule wins.
      */
 
      /* ---------- Base (desktop) ---------- */
      .outer-wrapper { padding: 18px 8px; }
      .email-container { width: 100%; max-width: 700px; border-radius: 12px; }
 
      .header-padding { padding: 28px 42px 26px; }
      .header-logo { width: 240px; max-width: 100%; height: auto; }
 
      .banner-padding { padding: 30px 38px; }
      .banner-title { font-size: 34px; line-height: 1.2; }
      .banner-text { max-width: 70%; font-size: 18px; line-height: 1.55; }
 
      .body-padding { padding: 36px 46px 30px; }
      .body-heading { font-size: 21px; }
      .body-text { font-size: 19px; }
 
      .otp-container { padding: 28px 14px 16px; }
      .otp-cell { padding: 0 5px; }
      .otp-digit {
        width: 62px;
        height: 72px;
        line-height: 72px;
        font-size: 38px;
        border-radius: 10px;
      }
      .otp-validity { font-size: 16px; line-height: 1.5; }
 
      .security-icon-cell { width: 50px; padding: 20px 10px; }
      .security-icon {
        width: 50px;
        height: 50px;
        line-height: 50px;
        font-size: 24px;
      }
      .security-text-cell { padding: 18px 20px; }
      .security-heading { font-size: 20px; }
      .security-text { font-size: 15px; }
 
      /* Footer is stacked on every screen size */
      .footer-padding { padding: 22px 18px; }
      .footer-logo-cell,
      .footer-content-cell {
        display: block;
        width: 100%;
        box-sizing: border-box;
      }
      .footer-logo-cell { padding: 0 0 18px; text-align: center; }
      .footer-logo { width: 160px; max-width: 100%; height: auto; margin: 0 auto; }
      .footer-content-cell {
        border-top: 1px solid #3d78d8;
        padding: 15px 0 0;
        text-align: left;
      }
 
      /* ---------- Tablet ---------- */
      @media only screen and (max-width: 700px) {
        .email-container { max-width: 100%; }
        .header-padding { padding: 24px 28px; }
        .banner-padding { padding: 26px 28px; }
        .banner-text { max-width: 80%; }
        .body-padding { padding: 30px 28px; }
        .footer-padding { padding: 20px; }
      }
 
      /* ---------- Mobile ---------- */
      @media only screen and (max-width: 480px) {
        .outer-wrapper { padding: 8px 4px; }
        .email-container { border-radius: 8px; }
 
        .header-padding { padding: 20px 18px; }
        .header-logo { width: 175px; }
 
        .banner-padding { padding: 24px 18px; }
        .banner-title { font-size: 25px; line-height: 1.25; }
        .banner-text { max-width: 70%; font-size: 15px; line-height: 1.5; }
 
        .body-padding { padding: 26px 18px; }
        .body-heading { font-size: 19px; }
        .body-text { font-size: 16px; }
 
        .otp-container { padding: 22px 5px 14px; }
        .otp-cell { padding: 0 3px; }
        .otp-digit {
          width: 39px;
          height: 48px;
          line-height: 48px;
          font-size: 25px;
          border-radius: 7px;
        }
        .otp-validity { font-size: 13px; }
 
        .security-icon-cell { width: 48px; padding: 15px 8px; }
        .security-icon { width: 40px; height: 40px; line-height: 40px; font-size: 20px; }
        .security-text-cell { padding: 15px 12px; }
        .security-heading { font-size: 17px; }
        .security-text { font-size: 13px; }
 
        .footer-padding { padding: 20px 18px; }
      }
    </style>
  </head>
  <body
    style="
      margin: 0;
      padding: 0;
      background: #f2f6fb;
      font-family: Arial, Helvetica, sans-serif;
      color: #10234d;
    "
  >
    <table
      role="presentation"
      width="100%"
      class="outer-wrapper"
      cellpadding="0"
      cellspacing="0"
      border="0"
      style="width: 100%; background: #f2f6fb"
    >
      <tr>
        <td align="center">
          <!-- MAIN EMAIL CONTAINER -->
          <table
            role="presentation"
            width="700"
            class="email-container"
            cellpadding="0"
            cellspacing="0"
            border="0"
            style="background: #ffffff; overflow: hidden"
          >
            <!-- TOP BRAND HEADER -->
            <tr>
              <td
                style="
                  padding: 0;
                  background: #ffffff;
                  background-image: url('https://AuthSystem.AuthSystem.com/assets/bgImg.png');
                  background-position: center;
                  background-size: cover;
                  background-repeat: no-repeat;
                "
              >
                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                >
                  <tr>
                    <td class="header-padding">
                      <img
                        class="header-logo"
                        src="https://AuthSystem.AuthSystem.com/assets/Talvo-Logo-CGGnsPbK.svg"
                        alt="AuthSystem — Built for what's next"
                        width="240"
                        style="display: block; border: 0"
                      />
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
 
            <!-- BLUE OTP BANNER -->
            <tr>
              <td
                class="banner-padding"
                style="
                  background-color: #0b5fd1;
                  background-image: url('banner.svg');
                  background-position: center;
                  background-size: cover;
                  background-repeat: no-repeat;
                  color: #ffffff;
                "
              >
                <h1
                  class="banner-title"
                  style="margin: 0; color: #ffffff; font-weight: 700"
                >
                  Your Verification Code
                </h1>
                <p
                  class="banner-text"
                  style="margin: 18px 0 0; color: #edf5ff"
                >
                  Use the 6-digit OTP below to complete your email
                  verification on AuthSystem.
                </p>
              </td>
            </tr>
 
            <!-- EMAIL BODY -->
            <tr>
              <td class="body-padding">
                <p
                  class="body-heading"
                  style="margin: 0; color: #111f3d; line-height: 1.4; font-weight: 700"
                >
                  Dear ${escapeHtml(name || 'User')},
                </p>
                <p
                  class="body-text"
                  style="margin: 18px 0 0; color: #152644; line-height: 1.55"
                >
                  Your one-time password (OTP) to verify your email address on
                  AuthSystem is:
                </p>
 
                <!-- OTP BOX -->
                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  style="
                    margin-top: 24px;
                    background: #f2f8ff;
                    border: 1px solid #cfe5ff;
                    border-radius: 14px;
                  "
                >
                  <tr>
                    <td align="center" class="otp-container">
                      <table
                        role="presentation"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                        align="center"
                      >
                        <tr>${otpBoxes}
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td align="center" style="padding: 0 12px 23px">
                      <table
                        role="presentation"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                        align="center"
                      >
                        <tr>
                          <td valign="middle" style="padding-right: 4px">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="22"
                              height="22"
                              viewBox="0 0 64 64"
                            >
                              <circle cx="32" cy="32" r="25" fill="#fea501" stroke="#e68f00" stroke-width="2" />
                              <circle cx="32" cy="32" r="20" fill="#fff3df" />
                              <g fill="#fea501">
                                <circle cx="32" cy="17" r="1.3" />
                                <circle cx="39.5" cy="19" r="1.3" />
                                <circle cx="45" cy="24.5" r="1.3" />
                                <circle cx="47" cy="32" r="1.3" />
                                <circle cx="45" cy="39.5" r="1.3" />
                                <circle cx="39.5" cy="45" r="1.3" />
                                <circle cx="32" cy="47" r="1.3" />
                                <circle cx="24.5" cy="45" r="1.3" />
                                <circle cx="19" cy="39.5" r="1.3" />
                                <circle cx="17" cy="32" r="1.3" />
                                <circle cx="19" cy="24.5" r="1.3" />
                                <circle cx="24.5" cy="19" r="1.3" />
                              </g>
                              <path
                                d="M32 20 V32 L41 38"
                                fill="none"
                                stroke="#fea501"
                                stroke-width="3"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                              />
                              <circle cx="32" cy="32" r="2" fill="#fea501" />
                            </svg>
                          </td>
                          <td valign="middle" class="otp-validity" style="color: #526783">
                            This OTP is valid for
                            <strong style="color: #f36b12">2 minutes</strong>
                            only.
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
 
                <!-- SECURITY NOTICE -->
                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  style="margin-top: 30px; background: #fff8ee; border-radius: 12px"
                >
                  <tr>
                    <td
                      class="security-icon-cell"
                      align="center"
                      valign="middle"
                    >
                      <div
                        class="security-icon"
                        style="
                          background-color: #ffe6bd;
                          border-radius: 50%;
                          text-align: center;
                        "
                      >
                        &#128274;
                      </div>
                    </td>
                    <td
                      class="security-text-cell"
                      valign="middle"
                      style="border-left: 1px solid #d8dce3"
                    >
                      <p
                        class="security-heading"
                        style="margin: 0; color: #123b7a; line-height: 1.35; font-weight: 700"
                      >
                        For your security
                      </p>
                      <p
                        class="security-text"
                        style="margin: 7px 0 0; color: #526783; line-height: 1.55"
                      >
                        Do not share this OTP with anyone. AuthSystem will never
                        ask for your OTP via phone, email, or chat.
                      </p>
                    </td>
                  </tr>
                </table>
 
                <!-- SUPPORT MESSAGE -->
                <div style="height: 1px; background: #d8e3ef; margin-top: 24px"></div>
                <p
                  style="margin: 18px 0 0; color: #526783; font-size: 15px; line-height: 1.6"
                >
                  If you did not request this code, please ignore this email or
                  <a
                    href="mailto:support@AuthSystem.com"
                    style="color: #0874ed; text-decoration: underline"
                    >contact our support team</a
                  >.
                </p>
              </td>
            </tr>
 
            <!-- FOOTER -->
            <tr>
              <td
                class="footer-padding"
                style="background: #eaf4ff; border-radius: 12px"
              >
                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                >
                  <tr>
                    <td class="footer-logo-cell">
                      <img
                        class="footer-logo"
                        src="https://AuthSystem.AuthSystem.com/assets/Talvo-Logo-CGGnsPbK.svg"
                        width="160"
                        alt="AuthSystem"
                        style="display: block; border: 0"
                      />
                    </td>
                    <td class="footer-content-cell">
                      <p style="margin: 0; font-size: 13px; text-align: center">
                        &copy; AuthSystem. All rights reserved.
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;

  return html;
};

module.exports = {
  otpVerification,
};
