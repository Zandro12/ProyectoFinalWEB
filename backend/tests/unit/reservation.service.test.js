import { describe, test, expect, jest, beforeEach } from '@jest/globals';

// Pruebas unitarias del servicio: los repositorios y servicios dependientes se simulan.
const eventRepository = { findById: jest.fn(), reserveSpots: jest.fn(), releaseSpots: jest.fn() };
const reservationRepository = {
  findActiveByEventAndUser: jest.fn(),
  create: jest.fn(),
  deleteById: jest.fn(),
};
const ticketService = { issueForReservation: jest.fn(), discardForReservation: jest.fn() };
const mailService = { sendReservationConfirmation: jest.fn() };

jest.unstable_mockModule('../../src/repositories/event.repository.js', () => ({ eventRepository }));
jest.unstable_mockModule('../../src/repositories/reservation.repository.js', () => ({ reservationRepository }));
jest.unstable_mockModule('../../src/services/ticket.service.js', () => ({ ticketService }));
jest.unstable_mockModule('../../src/services/mail.service.js', () => ({ mailService }));

const { reservationService } = await import('../../src/services/reservation.service.js');

const user = { _id: 'u1', role: 'attendee' };
const future = () => new Date(Date.now() + 86400000);
const event = (patch = {}) => ({ _id: 'e1', status: 'published', date: future(), price: 10, currency: 'CRC', ...patch });

beforeEach(() => {
  jest.resetAllMocks();
  mailService.sendReservationConfirmation.mockResolvedValue(null);
});

describe('reservationService.create', () => {
  test('evento inexistente -> 404', async () => {
    eventRepository.findById.mockResolvedValue(null);
    await expect(reservationService.create({ eventId: 'e1' }, user)).rejects.toMatchObject({ statusCode: 404 });
  });

  test('evento en borrador -> 400', async () => {
    eventRepository.findById.mockResolvedValue(event({ status: 'draft' }));
    await expect(reservationService.create({ eventId: 'e1' }, user)).rejects.toMatchObject({ statusCode: 400 });
  });

  test('evento pasado -> 400', async () => {
    eventRepository.findById.mockResolvedValue(event({ date: new Date(Date.now() - 1000) }));
    await expect(reservationService.create({ eventId: 'e1' }, user)).rejects.toMatchObject({ statusCode: 400 });
  });

  test('reservación duplicada -> 409', async () => {
    eventRepository.findById.mockResolvedValue(event());
    reservationRepository.findActiveByEventAndUser.mockResolvedValue({ _id: 'r0' });
    await expect(reservationService.create({ eventId: 'e1' }, user)).rejects.toMatchObject({ statusCode: 409 });
    expect(eventRepository.reserveSpots).not.toHaveBeenCalled();
  });

  test('sin cupo -> 409 (agotado)', async () => {
    eventRepository.findById.mockResolvedValue(event({ availableSpots: 0 }));
    reservationRepository.findActiveByEventAndUser.mockResolvedValue(null);
    eventRepository.reserveSpots.mockResolvedValue(null);
    await expect(reservationService.create({ eventId: 'e1', quantity: 1 }, user)).rejects.toMatchObject({
      statusCode: 409,
    });
  });

  test('si falla el registro devuelve los espacios (compensación)', async () => {
    eventRepository.findById.mockResolvedValue(event());
    reservationRepository.findActiveByEventAndUser.mockResolvedValue(null);
    eventRepository.reserveSpots.mockResolvedValue(event());
    reservationRepository.create.mockRejectedValue(new Error('caída de la base de datos'));
    await expect(reservationService.create({ eventId: 'e1', quantity: 2 }, user)).rejects.toThrow('caída');
    expect(eventRepository.releaseSpots).toHaveBeenCalledWith('e1', 2);
  });

  test('si falla la emisión de entradas deshace la reservación y los espacios', async () => {
    eventRepository.findById.mockResolvedValue(event());
    reservationRepository.findActiveByEventAndUser.mockResolvedValue(null);
    eventRepository.reserveSpots.mockResolvedValue(event());
    reservationRepository.create.mockResolvedValue({ _id: 'r1', quantity: 1 });
    ticketService.issueForReservation.mockRejectedValue(new Error('fallo QR'));
    await expect(reservationService.create({ eventId: 'e1', quantity: 1 }, user)).rejects.toThrow('fallo QR');
    expect(reservationRepository.deleteById).toHaveBeenCalledWith('r1');
    expect(eventRepository.releaseSpots).toHaveBeenCalledWith('e1', 1);
  });

  test('un fallo del correo nunca afecta la reservación', async () => {
    eventRepository.findById.mockResolvedValue(event());
    reservationRepository.findActiveByEventAndUser.mockResolvedValue(null);
    eventRepository.reserveSpots.mockResolvedValue(event());
    reservationRepository.create.mockResolvedValue({ _id: 'r1', quantity: 1 });
    ticketService.issueForReservation.mockResolvedValue([{ _id: 't1' }]);
    mailService.sendReservationConfirmation.mockImplementation(() => {
      throw new Error('correo caído');
    });
    const result = await reservationService.create({ eventId: 'e1', quantity: 1 }, user);
    expect(result.reservation._id).toBe('r1');
    expect(result.tickets).toHaveLength(1);
  });
});
