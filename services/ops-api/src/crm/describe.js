/** Plain-text body for a CRM record: the worker's words first, then the facts a technician needs. */
export function ticketDetails(ticket) {
  const machine = ticket.machine_name ?? ticket.machine_id;
  const who = ticket.worker_name ? `${ticket.worker_name} (${ticket.worker_id})` : ticket.worker_id;
  const lines = [
    ticket.description,
    '',
    `Machine: ${machine}${ticket.site_name ? ` · ${ticket.site_name}` : ''}`,
    `Reported by: ${who}, by voice${ticket.language ? ` (${ticket.language})` : ''}`,
    `Machine stopped: ${ticket.still_down ? 'yes' : 'no'} · Safety hazard: ${ticket.safety_hazard ? 'YES' : 'no'}`,
    `Assigned to: ${ticket.assignee_name ?? ticket.assigned_team ?? 'not yet assigned'}`,
    ticket.recurring ? `Recurring fault. Linked tickets: ${(ticket.linked_ticket_ids ?? []).join(', ') || 'none'}` : 'First report of this fault',
    `KamSathi ticket: ${ticket.id}`,
  ];
  return lines.join('\n');
}
