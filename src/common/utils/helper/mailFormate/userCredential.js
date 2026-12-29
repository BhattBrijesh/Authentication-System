const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const welcomeEmailTemplate = ({ name, email, password }) => {
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AuthSystem Login Credentials</title>
 
    <style>
 
      /* ---------- Base (desktop) ---------- */
      img { max-width: 100%; height: auto; display: block; }
 
      .main-container { width: 100%; max-width: 700px; border-radius: 16px; }
 
      .email-header { padding: 0 42px 20px }
      .email-logo { width: 200px; }
 
      .email-body { padding: 38px 48px 30px; }
 
      .welcome-text { font-size: 15px; line-height: 20px; letter-spacing: 2.5px; }
      .welcome-title { font-size: 42px; line-height: 48px; }
      .success-text { font-size: 23px; line-height: 31px; }
      .description-text { font-size: 14px; line-height: 24px; }
 
      .credential-title-cell { padding: 17px 22px 10px 25px; }
      .credential-heading { font-size: 21px; line-height: 27px; }
      .credential-cell { width: 48%; padding: 7px 18px 20px 25px; }
      .credential-label { font-size: 15px; line-height: 21px; }
      .credential-value {
        font-size: 16px;
        line-height: 23px;
        word-break: break-word;
      }
 
      .login-button { width: 280px; }
      .login-button-link {
        display: block;
        padding: 14px 0;
        font-size: 19px;
        line-height: 25px;
      }
 
      .security-icon-cell { width: 105px; padding: 17px 8px; }
      .security-text-cell { padding: 15px 18px; }
      .security-heading { font-size: 19px; line-height: 24px; }
      .security-description { font-size: 14px; line-height: 21px; }
 
      .footer-cell { padding: 17px 15px; }
 
      /* ---------- Tablet ---------- */
      @media only screen and (max-width: 768px) {
        .main-container { max-width: 100%; }
        .email-header { padding: 0px 30px 20px}
        .email-logo { width: 170px; }
        .email-body { padding: 30px 30px 25px; }
        .welcome-title { font-size: 36px; line-height: 42px; }
        .success-text { font-size: 20px; line-height: 28px; }
        .credential-cell { padding: 7px 12px 20px 18px; }
        .credential-heading { font-size: 19px; }
        .login-button { width: 250px; }
      }
 
      /* ---------- Mobile ---------- */
      @media only screen and (max-width: 480px) {
        .main-container { border-radius: 10px; }
        .email-header { padding: 0px 20px 16px}
        .email-logo { width: 140px; }
        .email-body { padding: 25px 18px 22px; }
 
        .welcome-text { font-size: 12px; letter-spacing: 1.8px; }
        .welcome-title { font-size: 30px; line-height: 36px; }
        .success-text { font-size: 17px; line-height: 25px; }
        .description-text { font-size: 13px; line-height: 21px; }
 
        .credential-title-cell { padding: 15px 15px 8px; }
        .credential-heading { font-size: 17px; line-height: 23px; }
        /* Stack email and password vertically */
        .credential-cell { display: block; width: auto; padding: 10px 18px 15px; }
        .credential-value {
          font-size: 14px;
          line-height: 21px;
          overflow-wrap: anywhere;
        }
 
        .login-button { width: 100%; }
        .login-button-link { padding: 13px 15px; font-size: 17px; }
 
        .security-icon-cell { width: 75px; padding: 15px 5px; }
        .security-text-cell { padding: 12px; }
        .security-heading { font-size: 16px; line-height: 22px; }
        .security-description { font-size: 12px; line-height: 19px; }
 
        .footer-cell { padding: 15px 10px; }
      }
    </style>
  </head>
 
  <body
    style="
      margin: 0;
      padding: 0;
      background-color: #f4f8fc;
      font-family: Arial, Helvetica, sans-serif;
    "
  >
    <!-- PAGE BACKGROUND -->
    <table
      role="presentation"
      width="100%"
      cellpadding="0"
      cellspacing="0"
      border="0"
      style="width: 100%; background-color: #f4f8fc"
    >
      <tr>
        <td align="center" style="padding: 18px 8px">
          <!-- MAIN CONTAINER -->
          <table
            role="presentation"
            width="700"
            class="main-container"
            cellpadding="0"
            cellspacing="0"
            border="0"
            style="background-color: #ffffff; overflow: hidden"
          >
            <!-- ================= HEADER ================= -->
            <tr>
              <td
                class="email-header"
                style="
                  background-color: #0b5fd1;
                  background-image: url('https://AuthSystem.AuthSystem.com/assets/bgImg.png');
                  background-repeat: no-repeat;
                  background-position: center;
                  background-size: cover;
                "
              >
                <img
                  src="https://AuthSystem.AuthSystem.com/assets/Talvo-Logo-CGGnsPbK.svg"
                  alt="AuthSystem"
                  width="200"
                  class="email-logo"
                  style="border: 0"
                />
              </td>
            </tr>
 
            <!-- ================= BODY ================= -->
            <tr>
              <td class="email-body">
                <p
                  class="welcome-text"
                  style="margin: 0; color: #1675f2; font-weight: 700"
                >
                  WELCOME TO AuthSystem
                </p>
 
                <h1
                  class="welcome-title"
                  style="margin: 10px 0 0; padding: 0; color: #07163e; font-weight: 700"
                >
                  Hi ${escapeHtml(name || 'there')},
                </h1>
 
                <p
                  class="success-text"
                  style="margin: 5px 0 0; color: #3e5272"
                >
                  Your account has been created successfully!
                </p>
 
                <p
                  class="description-text"
                  style="margin: 10px 0 0; color: #52637d"
                >
                  You can now log in to AuthSystem using the credentials below and
                  start exploring.
                </p>
 
                <!-- ================= CREDENTIAL BOX ================= -->
                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  style="
                    margin-top: 22px;
                    background-color: #eef6ff;
                    border-radius: 9px;
                    border-left: 5px solid #1675f2;
                  "
                >
                  <!-- TITLE -->
                  <tr>
                    <td colspan="2" class="credential-title-cell">
                      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                        <tr>
                          <td
                            width="50"
                            height="50"
                            align="center"
                            valign="middle"
                            style="
                              width: 50px;
                              height: 50px;
                              background-color: #dcebff;
                              border-radius: 50%;
                              color: #1675f2;
                              font-size: 24px;
                              font-weight: bold;
                            "
                          >
                            &#128100;
                          </td>
                          <td
                            class="credential-heading"
                            style="padding-left: 14px; color: #123b7a; font-weight: 700"
                          >
                            Your Login Credentials
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
 
                  <!-- CREDENTIAL VALUES -->
                  <tr>
                    <!-- EMAIL -->
                    <td valign="top" class="credential-cell">
                      <p class="credential-label" style="margin: 0; color: #52637d">
                        Email Address
                      </p>
                      <p
                        class="credential-value"
                        style="margin: 4px 0 0; color: #102f62; font-weight: 700"
                      >
                        ${escapeHtml(email)}
                      </p>
                    </td>
 
                    <!-- PASSWORD -->
                    <td valign="top" class="credential-cell">
                      <p class="credential-label" style="margin: 0; color: #52637d">
                        Temporary Password
                      </p>
                      <p
                        class="credential-value"
                        style="margin: 4px 0 0; color: #102f62; font-weight: 700"
                      >
                        ${escapeHtml(password)}
                      </p>
                    </td>
                  </tr>
                </table>
 
                <!-- ================= LOGIN BUTTON ================= -->
                <table
                  role="presentation"
                  width="280"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  align="center"
                  class="login-button"
                  style="margin-top: 22px"
                >
                  <tr>
                    <td
                      align="center"
                      style="background-color: #fea501; border-radius: 9px"
                    >
                      <a
                        class="login-button-link"
                        href="${escapeHtml(process.env.FRONTEND_URL)}"
                        target="_blank"
                        style="
                          color: #ffffff;
                          text-decoration: none;
                          font-weight: 700;
                          text-align: center;
                        "
                      >
                        Login to AuthSystem &rarr;
                      </a>
                    </td>
                  </tr>
                </table>
 
                <!-- ================= SECURITY BOX ================= -->
                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  style="margin-top: 22px; background-color: #fff8ed; border-radius: 9px"
                >
                  <tr>
                    <td
                      class="security-icon-cell"
                      align="center"
                      valign="middle"
                    >
                      <table
                        role="presentation"
                        width="58"
                        height="58"
                        cellpadding="0"
                        cellspacing="0"
                        border="0"
                        style="
                          width: 58px;
                          height: 58px;
                          background-color: #ffeac7;
                          border-radius: 50%;
                        "
                      >
                        <tr>
                          <td
                            align="center"
                            valign="middle"
                            style="color: #fea501; font-size: 27px; line-height: 58px"
                          >
                            &#128272;
                          </td>
                        </tr>
                      </table>
                    </td>
 
                    <td
                      class="security-text-cell"
                      valign="middle"
                      style="border-left: 1px solid #d9dde4"
                    >
                      <p
                        class="security-heading"
                        style="margin: 0; color: #123b7a; font-weight: 700"
                      >
                        For your security
                      </p>
                      <p
                        class="security-description"
                        style="margin: 5px 0 0; color: #52637d"
                      >
                        Please change your password after your first login. Do
                        not share your login credentials with anyone.
                      </p>
                    </td>
                  </tr>
                </table>
 
                <!-- ================= SUPPORT ================= -->
                <div style="height: 1px; background-color: #d8e0ea; margin-top: 20px"></div>
 
                <p
                  style="margin: 15px 0 0; color: #3f5270; font-size: 14px; line-height: 21px"
                >
                  If you did not request this account, please
                  <a
                    href="mailto:support@AuthSystem.com"
                    style="color: #006dff; text-decoration: underline"
                    >contact our support team</a
                  >.
                </p>
 
                <p
                  style="margin: 18px 0 0; color: #52637d; font-size: 14px; line-height: 21px"
                >
                  Regards,<br />
                  <strong style="color: #102f62; font-size: 16px">AuthSystem Team</strong>
                </p>
              </td>
            </tr>
 
            <!-- ================= FOOTER ================= -->
            <tr>
              <td align="center" class="footer-cell" style="background-color: #eaf4ff">
                <p style="margin: 0; color: #52637d; font-size: 12px; line-height: 18px">
                  &copy; ${new Date().getFullYear()} AuthSystem. All rights reserved.
                </p>
                <p style="margin: 3px 0 0; color: #52637d; font-size: 12px; line-height: 18px">
                  This is an automated email. Please do not reply.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return html;
};

module.exports = {
  welcomeEmailTemplate,
};
