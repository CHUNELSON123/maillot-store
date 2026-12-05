import { NotchPayService } from './notchpay.service';

jest.mock('../../../infrastructure/database/prisma.service', () => ({ PrismaService: class {} }));

describe('NotchPay temporary checkout shutdown', () => {
  const prisma = { payment: { findFirst: jest.fn(), updateMany: jest.fn() } };
  const orders = { executeGuest: jest.fn(), execute: jest.fn() };
  const payments = { updateStatus: jest.fn() };
  const service = new NotchPayService(prisma as never, orders as never, payments as never);
  const dto = { orderId: 'order-id', guestAccessToken: 'a'.repeat(64) };

  it.each([
    ['hosted checkout', () => service.initialize(dto)],
    ['mobile money charge', () => service.charge({ ...dto, method: 'mtn', phone: '+237670000000' })],
    ['cash payment selection', () => service.selectCash(dto)],
    ['payment verification', () => service.verify(dto)],
  ])('rejects %s while online checkout is unavailable', async (_action, request) => {
    await expect(request()).rejects.toThrow('Online payments are temporarily unavailable');
  });
});
