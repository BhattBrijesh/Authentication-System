const bcrypt = require('bcrypt');

exports.createHashPin = async (pin) => {
  try {
    const salt = await bcrypt.genSalt(11);
    const hashedMPin = await bcrypt.hash(pin, salt);
    return hashedMPin;
  } catch (error) {
    console.error(error);
  }
};
