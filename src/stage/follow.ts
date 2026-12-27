/**
 * A value that travels to its goal like a camera on a heavy head: it starts
 * softly, never overshoots, and can change its mind halfway without a jerk.
 */
export class Follow {
  private lead: number;
  private speed = 0;
  constructor(public at: number) {
    this.lead = at;
  }
  jump(to: number) {
    this.at = this.lead = to;
    this.speed = 0;
  }
  /** time is roughly a third of the whole move, in seconds. */
  to(goal: number, time: number, dt: number) {
    this.lead += (goal - this.lead) * (1 - Math.exp((-dt / time) * 2.2));
    const w = 2 / time;
    const x = w * dt;
    const fade = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const off = this.at - this.lead;
    const push = (this.speed + w * off) * dt;
    this.speed = (this.speed - w * push) * fade;
    this.at = this.lead + (off + push) * fade;
    return this.at;
  }
}
