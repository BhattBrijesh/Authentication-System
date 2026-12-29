const router = require('express').Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// GET /api/v1/students — list user's students
router.get('/', async (req, res, next) => {
  try {
    const userId = req.headers['x-user-id'];
    const students = await prisma.student.findMany({ where: { userId, isActive: true } });
    res.json({ students });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/students — add student
router.post('/', async (req, res, next) => {
  try {
    const userId = req.headers['x-user-id'];
    const { name, rollNumber, className, section, institutionId, academicYear } = req.body;
    const student = await prisma.student.create({
      data: { userId, name, rollNumber, className, section, institutionId, academicYear },
    });
    res.status(201).json({ student });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/v1/students/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const userId = req.headers['x-user-id'];
    await prisma.student.updateMany({
      where: { id: req.params.id, userId },
      data: { isActive: false },
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/students/institutions — linked institutions
router.get('/institutions', async (req, res, next) => {
  try {
    const userId = req.headers['x-user-id'];
    const links = await prisma.userInstitution.findMany({ where: { userId } });
    res.json({ institutions: links });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/students/institutions — link institution
router.post('/institutions', async (req, res, next) => {
  try {
    const userId = req.headers['x-user-id'];
    const { institutionId, institutionName, erpCode } = req.body;
    const link = await prisma.userInstitution.upsert({
      where: { userId_institutionId: { userId, institutionId } },
      update: { institutionName },
      create: { userId, institutionId, institutionName, erpCode },
    });
    res.status(201).json({ link });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
