/* Stop takes Send's place under the pointer while a reply is written: a click on it this soon
   after a click on Send is the second half of a double click on Send, not a Stop (a slower one,
   or Esc, stops). A question sent with Enter leaves Stop at once: no pointer was on Send.

   The gap is measured between the two clicks themselves (each event's own timeStamp, when the
   input happened), not when each handler ran: on a busy main thread the second click of a double
   click can be handled well after STOP_GRACE_MS and must still not count as Stop. */

export const STOP_GRACE_MS = 300;

/** The part of an event the guard reads. */
export interface Stamped {
  timeStamp: number;
}

export interface StopGuard {
  /** A question was sent: by a click on Send (`click`, that click event), or not (Enter). */
  sent: (click: Stamped | null) => void;
  /** Whether this click on Stop is a Stop (false: the second half of a double click on Send). */
  mayStop: (click: Stamped) => boolean;
}

export function createStopGuard(): StopGuard {
  let sentAt = -Infinity;
  return {
    sent: (click) => {
      sentAt = click ? click.timeStamp : -Infinity;
    },
    mayStop: (click) => click.timeStamp - sentAt >= STOP_GRACE_MS,
  };
}
