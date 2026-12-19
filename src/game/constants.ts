export const TRACK_LENGTH = 7150; // metres
export const BASE_HALF_WIDTH = 15; // metres at width factor 1

// Visual-only elevation profile for the depth pilot.
export const CREST_START_U = 0.1;
export const CREST_PEAK_U = 0.122;
export const CREST_END_U = 0.162;
export const CREST_HEIGHT = 7.0; // metres

export const GHOST_NAME = 'VECTORUNIT_RALF';
export const GHOST_TIME = 101.86; // seconds, exact rival target

export const MAX_SPEED = 155; // mph
export const BOOST_SPEED = 192; // mph
export const BOOST_DURATION = 2.0; // seconds
export const BOOST_KICK = 30; // mph added on gate pass
export const BOOST_ACCEL = 62; // mph per second during boost
export const ACCEL = 28; // mph per second
export const BRAKE = 72; // mph per second
export const COAST_DRAG = 10; // mph per second
export const OVERSPEED_DRAG = 16; // mph per second above MAX_SPEED
export const MPH_TO_MPS = 0.44704;

export const STEER_RATE = 1.18; // lateral units per second at full speed
export const CURVE_PUSH = 0.24; // lateral push per second at full speed
export const LAT_RESPONSE = 8; // steering response
export const BANK_LIMIT = 1.0;
export const BANK_SPEED_LOSS = 0.88;
export const BANK_COOLDOWN = 0.35;

export const GATE_SPAN = 0.28;
export const GATE_PENALTY = 1.0; // seconds
export const BARREL_SPEED_MULT = 0.6; // lose 40 percent of current speed
export const BARREL_HIT_LATERAL = 0.145;
export const BARREL_RADIUS = 0.085;

export const BOAT_WIDTH_M = 5.4;
export const BOAT_LENGTH_M = 7.6;
