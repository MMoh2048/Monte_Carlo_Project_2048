/** Lecteur : avance dans une partie image par image. Il ne dessine rien. */

export class Player {
  /** `onChange(animate)` est appelé à chaque changement d'image ou d'état. */
  constructor(onChange) {
    this.onChange = onChange;
    this.frames = [];
    this.position = 0;
    this.playing = false;
    this.speed = 4; // coups par seconde
    this.timer = null;
  }

  get last() {
    return Math.max(0, this.frames.length - 1);
  }

  get frame() {
    return this.frames[this.position];
  }

  load(frames, position = 0, playing = true) {
    this.frames = frames;
    this.position = Math.min(position, this.last);
    this.setPlaying(playing);
  }

  setPlaying(playing) {
    if (playing && this.position >= this.last) this.position = 0; // « Revoir »
    this.playing = playing;
    this.schedule();
    this.onChange(false);
  }

  setSpeed(speed) {
    this.speed = speed;
    this.schedule();
    this.onChange(false);
  }

  /** Va à une image et met la lecture en pause. */
  seek(position, animate = false) {
    this.position = Math.max(0, Math.min(this.last, position));
    this.playing = false;
    this.schedule();
    this.onChange(animate);
  }

  schedule() {
    clearTimeout(this.timer);
    if (this.playing) this.timer = setTimeout(() => this.tick(), 1000 / this.speed);
  }

  tick() {
    this.position += 1;
    if (this.position >= this.last) this.playing = false;
    this.schedule();
    this.onChange(this.speed < 10); // trop rapide pour animer chaque coup
  }

  stop() {
    this.playing = false;
    clearTimeout(this.timer);
  }
}
