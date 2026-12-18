const nodemailer = require('nodemailer');
const env = require('./env');

const isMailerConfigured = Boolean(env.emailHost && env.emailUser && env.emailPass);

let transporter = null;

const getTransporter = () => {
  if (!isMailerConfigured) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.emailHost,
      port: env.emailPort,
      secure: env.emailPort === 465,
      auth: {
        user: env.emailUser,
        pass: env.emailPass,
      },
    });
  }
  return transporter;
};

module.exports = { getTransporter, isMailerConfigured };
