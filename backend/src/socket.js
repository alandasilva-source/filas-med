const { Server } = require('socket.io');
const { getPublicPanelPayload } = require('./utils/queue');

let ioInstance = null;

function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || '*',
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    },
  });

  ioInstance.on('connection', (socket) => {
    socket.on('disconnect', () => {});
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

async function broadcastQueueUpdate(prisma) {
  if (!ioInstance) return;
  try {
    const payload = await getPublicPanelPayload(prisma);
    ioInstance.emit('queue:updated', payload);
  } catch (err) {
    console.error('Erro ao emitir queue:updated:', err.message);
  }
}

function broadcastTicketCalled(ticketPublic) {
  if (!ioInstance || !ticketPublic) return;
  ioInstance.emit('ticket:called', ticketPublic);
}

function broadcastSevereAlert(alertPayload) {
  if (!ioInstance || !alertPayload) return;
  ioInstance.emit('alert:severe', alertPayload);
}

function broadcastAlertResolved(alertId) {
  if (!ioInstance || !alertId) return;
  ioInstance.emit('alert:resolved', { id: alertId });
}

module.exports = {
  initSocket,
  getIO,
  broadcastQueueUpdate,
  broadcastTicketCalled,
  broadcastSevereAlert,
  broadcastAlertResolved,
};
