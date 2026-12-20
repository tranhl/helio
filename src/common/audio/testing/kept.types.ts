/** A sound kept (see Kept), and the bytes it took when it was last put there. */
export interface Entry<Sound> {
  sound: Sound;
  bytes: number;
}
