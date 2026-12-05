async function logAudit({ prisma, req, user, action, entity, entityId = null, details }) {
  try {
    const ipHeader = req?.headers?.['x-forwarded-for'];
    const ipAddress =
      (typeof ipHeader === 'string' ? ipHeader.split(',')[0].trim() : null) ||
      req?.ip ||
      req?.socket?.remoteAddress ||
      null;

    await prisma.auditLog.create({
      data: {
        userId: user?.id || null,
        userEmail: user?.email || 'sistema@hospital.com',
        userRole: user?.role || 'SYSTEM',
        action,
        entity,
        entityId,
        details,
        ipAddress,
      },
    });
  } catch (err) {
    console.error('Erro ao registrar log de auditoria:', err.message);
  }
}

module.exports = { logAudit };
