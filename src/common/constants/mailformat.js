// const welcomeEmailTemplate = ({ name, email, password }) => {
//   const html = `<!doctype html>
// <html>
//   <head>
//     <meta charset="UTF-8" />
//     <meta name="viewport" content="width=device-width, initial-scale=1.0" />
//     <link
//       rel="stylesheet"
//       href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/7.3.1/css/all.min.css"
//     />

//     <link
//       rel="stylesheet"
//       href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0&icon_names=security"
//     />
//     <title>Welcome to Talvo</title>

//     <style>
//       /* Make images responsive */
//       img {
//         max-width: 100%;
//         height: auto;
//         display: block;
//       }

//       /* TABLET RESPONSIVENESS */
//       @media only screen and (max-width: 768px) {
//         .main-container {
//           width: 100% !important;
//           max-width: 100% !important;
//         }

//         .email-header {
//           padding: 20px 30px !important;
//         }

//         .email-logo {
//           width: 170px !important;
//         }

//         .email-body {
//           padding: 30px 30px 25px !important;
//         }

//         .welcome-title {
//           font-size: 36px !important;
//           line-height: 42px !important;
//         }

//         .success-text {
//           font-size: 20px !important;
//           line-height: 28px !important;
//         }

//         .credential-cell {
//           padding: 7px 12px 20px 18px !important;
//         }

//         .credential-heading {
//           font-size: 19px !important;
//         }

//         .login-button {
//           width: 250px !important;
//         }
//       }

//       /* MOBILE RESPONSIVENESS */
//       @media only screen and (max-width: 480px) {
//         .main-container {
//           width: 100% !important;
//           border-radius: 10px !important;
//         }

//         .email-header {
//           padding: 16px 20px !important;
//         }

//         .email-logo {
//           width: 140px !important;
//         }

//         .email-body {
//           padding: 25px 18px 22px !important;
//         }

//         .welcome-text {
//           font-size: 12px !important;
//           letter-spacing: 1.8px !important;
//         }

//         .welcome-title {
//           font-size: 30px !important;
//           line-height: 36px !important;
//         }

//         .success-text {
//           font-size: 17px !important;
//           line-height: 25px !important;
//         }

//         .description-text {
//           font-size: 13px !important;
//           line-height: 21px !important;
//         }

//         /* Stack email and password vertically */
//         .credential-row {
//           display: block !important;
//           width: 100% !important;
//         }

//         .credential-cell {
//           display: block !important;
//           width: auto !important;
//           padding: 10px 18px 15px !important;
//         }

//         .credential-heading {
//           font-size: 17px !important;
//           line-height: 23px !important;
//         }

//         .credential-value {
//           font-size: 14px !important;
//           line-height: 21px !important;
//           overflow-wrap: anywhere !important;
//         }

//         .credential-title-cell {
//           padding: 15px 15px 8px !important;
//         }

//         /* Login button */
//         .login-button {
//           width: 100% !important;
//         }

//         .login-button a {
//           display: block !important;
//           width: auto !important;
//           padding: 13px 15px !important;
//           font-size: 17px !important;
//           text-align: center !important;
//         }

//         /* Security section */
//         .security-icon-cell {
//           width: 75px !important;
//           padding: 15px 5px !important;
//         }

//         .security-text-cell {
//           padding: 12px !important;
//         }

//         .security-heading {
//           font-size: 16px !important;
//           line-height: 22px !important;
//         }

//         .security-description {
//           font-size: 12px !important;
//           line-height: 19px !important;
//         }

//         .footer-cell {
//           padding: 15px 10px !important;
//         }
//       }
//     </style>
//   </head>

//   <body
//     style="
//       margin: 0;
//       padding: 0;
//       background-color: #f4f8fc;
//       font-family: Arial, Helvetica, sans-serif;
//       overflow-x: hidden;
//     "
//   >
//     <!-- MAIN BACKGROUND -->
//     <table
//       width="700"
//       cellpadding="0"
//       cellspacing="0"
//       border="0"
//       class="main-container"
//       style="
//         width: 100%;
//         max-width: 700px;
//         background-color: #ffffff;
//         border-radius: 16px;
//         overflow: hidden;
//       "
//     >
//       <tr>
//         <td align="center">
//           <!-- MAIN CONTAINER -->
//           <table
//             width="700"
//             cellpadding="0"
//             cellspacing="0"
//             border="0"
//             style="
//               width: 100%;
//               max-width: 700px;
//               background-color: #ffffff;
//               border-radius: 16px;
//               overflow: hidden;
//             "
//           >
//             <!-- ================= HEADER ================= -->
//             <tr>
//               <td
//                 class="email-header"
//                 style="
//                   padding: 20px 42px 20px 42px;
//                   border-top-left-radius: 9px;
//                   border-top-right-radius: 9px;
//                   background-image: url('bgImg.png');
//                   background-repeat: no-repeat;
//                   background-position: center;
//                   background-size: cover;
//                   display: flex;
//                   align-items: center;
//                   justify-content: flex-start;
//                   gap: 20px;
//                 "
//               >
//                 <!-- LOGO -->
//                 <div
//                   style="
//                     font-size: 42px;
//                     line-height: 44px;
//                     font-weight: 700;
//                     letter-spacing: -1px;
//                   "
//                 >
//                   <!-- <span style="color: #fea501">Jiffy</span
//                   ><span style="color: #ffffff">Pay</span> -->
//                   <img
//                     src="Talvo-Logo.svg"
//                     alt=""
//                     width="200px"
//                     class="email-logo"
//                     style="width: 200px; max-width: 100%; height: auto"
//                   />
//                 </div>

//                 <!-- TAGLINE -->
//               </td>
//             </tr>

//             <!-- ================= BODY ================= -->
//             <tr>
//               <td class="email-body" style="padding: 38px 48px 30px 48px">
//                 <!-- WELCOME -->
//                 <p
//                   style="
//                     margin: 0;
//                     color: #1675f2;
//                     font-size: 15px;
//                     line-height: 20px;
//                     font-weight: 700;
//                     letter-spacing: 2.5px;
//                   "
//                   class="welcome-text"
//                 >
//                   WELCOME TO TALVO
//                 </p>

//                 <!-- NAME -->
//                 <h1
//                   style="
//                     margin: 10px 0 0 0;
//                     padding: 0;
//                     color: #07163e;
//                     font-size: 42px;
//                     line-height: 48px;
//                     font-weight: 700;
//                   "
//                   class="welcome-title"
//                 >
//                   <!-- Hi Team -->
//                   Hi ${name || 'there'},
//                 </h1>

//                 <!-- SUCCESS -->
//                 <p
//                   style="
//                     margin: 5px 0 0 0;
//                     color: #3e5272;
//                     font-size: 23px;
//                     line-height: 31px;
//                   "
//                   class="success-text"
//                 >
//                   Your account has been created successfully!
//                 </p>

//                 <!-- DESCRIPTION -->
//                 <p
//                   style="
//                     margin: 10px 0 0 0;
//                     color: #52637d;
//                     font-size: 14px;
//                     line-height: 24px;
//                   "
//                 >
//                   You can now log in to Talvo using the credentials below and
//                   start exploring.
//                 </p>

//                 <!-- ================= CREDENTIAL BOX ================= -->
//                 <table
//                   width="100%"
//                   cellpadding="0"
//                   cellspacing="0"
//                   border="0"
//                   style="
//                     margin-top: 22px;
//                     background-color: #eef6ff;
//                     border-radius: 9px;
//                     border-left: 5px solid #1675f2;
//                   "
//                 >
//                   <!-- TITLE -->
//                   <tr>
//                     <td
//                       colspan="3"
//                       class="credential-title-cell"
//                       style="padding: 17px 22px 10px 25px"
//                     >
//                       <table cellpadding="0" cellspacing="0" border="0">
//                         <tr>
//                           <!-- USER ICON -->
//                           <td
//                             width="50"
//                             height="50"
//                             align="center"
//                             valign="middle"
//                             style="
//                               width: 50px;
//                               height: 50px;
//                               background-color: #dcebff;
//                               border-radius: 50%;
//                               color: #1675f2;
//                               font-size: 24px;
//                               font-weight: bold;
//                             "
//                           >
//                             &#128100;
//                           </td>

//                           <td
//                             style="
//                               padding-left: 14px;
//                               color: #123b7a;
//                               font-size: 21px;
//                               line-height: 27px;
//                               font-weight: 700;
//                             "
//                           >
//                             Your Login Credentials
//                           </td>
//                         </tr>
//                       </table>
//                     </td>
//                   </tr>

//                   <!-- CREDENTIAL VALUES -->
//                   <tr>
//                     <!-- EMAIL -->
//                     <td
//                       width="48%"
//                       valign="top"
//                       style="padding: 7px 18px 20px 25px"
//                     >
//                       <p
//                         style="
//                           margin: 0;
//                           color: #52637d;
//                           font-size: 15px;
//                           line-height: 21px;
//                         "
//                       >
//                         Email Address
//                       </p>

//                       <table
//                         cellpadding="0"
//                         cellspacing="0"
//                         border="0"
//                         width="100%"
//                       >
//                         <tr>
//                           <td valign="middle" style="padding: 4px 0 0 0">
//                             <p
//                               style="
//                                 margin: 0;
//                                 color: #102f62;
//                                 font-size: 16px;
//                                 line-height: 23px;
//                                 font-weight: 700;
//                                 word-break: break-word;
//                               "
//                             >
//                               ${email}
//                             </p>
//                           </td>

//                           <!-- EMAIL ICON -->
//                           <td
//                             width="24"
//                             align="right"
//                             valign="middle"
//                             style="padding-left: 8px"
//                           >
//                             <i
//                               class="fa-regular fa-file"
//                               style="color: #1675f2"
//                             ></i>
//                           </td>
//                         </tr>
//                       </table>
//                     </td>

//                     <!-- PASSWORD -->
//                     <td
//                       width="48%"
//                       valign="top"
//                       style="padding: 7px 18px 20px 25px"
//                     >
//                       <p
//                         style="
//                           margin: 0;
//                           color: #52637d;
//                           font-size: 15px;
//                           line-height: 21px;
//                         "
//                       >
//                         Temporary Password
//                       </p>

//                       <table
//                         cellpadding="0"
//                         cellspacing="0"
//                         border="0"
//                         width="100%"
//                       >
//                         <tr>
//                           <td valign="middle" style="padding: 4px 0 0 0">
//                             <p
//                               style="
//                                 margin: 0;
//                                 color: #102f62;
//                                 font-size: 16px;
//                                 line-height: 23px;
//                                 font-weight: 700;
//                                 word-break: break-word;
//                               "
//                             >
//                               ${password}
//                             </p>
//                           </td>

//                           <!-- Password ICON -->
//                           <td
//                             width="24"
//                             align="right"
//                             valign="middle"
//                             style="padding-left: 8px"
//                           >
//                             <i
//                               class="fa-regular fa-file"
//                               style="color: #1675f2"
//                             ></i>
//                           </td>
//                         </tr>
//                       </table>
//                     </td>
//                   </tr>
//                 </table>

//                 <!-- ================= LOGIN BUTTON ================= -->
//                 <table
//                   cellpadding="0"
//                   cellspacing="0"
//                   border="0"
//                   align="center"
//                   style="margin-top: 22px"
//                 >
//                   <tr>
//                     <td
//                       align="center"
//                       style="background-color: #fea501; border-radius: 9px"
//                     >
//                       <a
//                         href="${process.env.FRONTEND_URL}"
//                         target="_blank"
//                         style="
//                           display: inline-block;
//                           width: 280px;
//                           padding: 14px 0;
//                           color: #ffffff;
//                           text-decoration: none;
//                           font-size: 19px;
//                           line-height: 25px;
//                           font-weight: 700;
//                         "
//                       >
//                         Login to AuthSystem
//                         <span
//                           style="
//                             font-size: 25px;
//                             margin-left: 8px;
//                             vertical-align: -2px;
//                           "
//                         >
//                           →
//                         </span>
//                       </a>
//                     </td>
//                   </tr>
//                 </table>

//                 <!-- ================= SECURITY BOX ================= -->
//                 <table
//                   width="100%"
//                   cellpadding="0"
//                   cellspacing="0"
//                   border="0"
//                   style="
//                     margin-top: 22px;
//                     background-color: #fff8ed;
//                     border-radius: 9px;
//                   "
//                 >
//                   <tr>
//                     <!-- ICON -->
//                     <td
//                       width="105"
//                       align="center"
//                       valign="middle"
//                       style="padding: 17px 8px"
//                     >
//                       <table
//                         width="58"
//                         height="58"
//                         cellpadding="0"
//                         cellspacing="0"
//                         border="0"
//                         style="
//                           width: 58px;
//                           height: 58px;
//                           background-color: #ffeac7;
//                           border-radius: 50%;
//                         "
//                       >
//                         <tr>
//                           <td style="position: relative">
//                             <span
//                               class="material-symbols-outlined"
//                               style="
//                                 position: absolute;
//                                 top: 50%;
//                                 left: 50%;
//                                 transform: translate(-50%, -50%);
//                                 color: #fea501;
//                                 font-size: 27px;
//                               "
//                             >
//                               security
//                             </span>
//                           </td>
//                         </tr>
//                       </table>
//                     </td>

//                     <!-- SECURITY TEXT -->
//                     <td
//                       valign="middle"
//                       style="border-left: 1px solid #d9dde4; padding: 15px 18px"
//                     >
//                       <p
//                         style="
//                           margin: 0;
//                           color: #123b7a;
//                           font-size: 19px;
//                           line-height: 24px;
//                           font-weight: 700;
//                         "
//                       >
//                         For your security
//                       </p>

//                       <p
//                         style="
//                           margin: 5px 0 0 0;
//                           color: #52637d;
//                           font-size: 14px;
//                           line-height: 21px;
//                         "
//                       >
//                         Please change your password after your first login. Do
//                         not share your login credentials with anyone.
//                       </p>
//                     </td>
//                   </tr>
//                 </table>

//                 <!-- ================= SUPPORT ================= -->

//                 <div
//                   style="
//                     height: 1px;
//                     background-color: #d8e0ea;
//                     margin-top: 20px;
//                   "
//                 ></div>

//                 <p
//                   style="
//                     margin: 15px 0 0 0;
//                     color: #3f5270;
//                     font-size: 14px;
//                     line-height: 21px;
//                   "
//                 >
//                   If you did not request this account, please
//                   <a
//                     href="mailto:support@Talvo.com"
//                     style="color: #006dff; text-decoration: underline"
//                   >
//                     contact our support team </a
//                   >.
//                 </p>

//                 <!-- REGARDS -->
//                 <p
//                   style="
//                     margin: 18px 0 0 0;
//                     color: #52637d;
//                     font-size: 14px;
//                     line-height: 21px;
//                   "
//                 >
//                   Regards,<br />

//                   <strong style="color: #102f62; font-size: 16px">
//                     AuthSystem Team
//                   </strong>
//                 </p>
//               </td>
//             </tr>

//             <!-- ================= FOOTER ================= -->
//             <tr>
//               <td
//                 align="center"
//                 style="background-color: #eaf4ff; padding: 17px 15px"
//               >
//                 <p
//                   style="
//                     margin: 0;
//                     color: #52637d;
//                     font-size: 12px;
//                     line-height: 18px;
//                   "
//                 >
//                   © 2025 Zyenvero. All rights reserved.
//                 </p>

//                 <p
//                   style="
//                     margin: 3px 0 0 0;
//                     color: #52637d;
//                     font-size: 12px;
//                     line-height: 18px;
//                   "
//                 >
//                   This is an automated email. Please do not reply.
//                 </p>
//               </td>
//             </tr>
//           </table>
//         </td>
//       </tr>
//     </table>
//   </body>
// </html>
// `;
//   return html;
// };

// module.exports = {
//   welcomeEmailTemplate,
// };
