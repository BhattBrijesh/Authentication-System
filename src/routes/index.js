const authRoutes = require('@/modules/auth/auth.routes');
const express = require('express');
const router = express.Router();

router.use('/auth', authRoutes);
// router.use("/students", studentRoutes);
module.exports = router;
