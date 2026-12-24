// What several modules need to know about the running game.
export function makeState({ yaw, pitch }) {
  return {
    /** 'title', 'walk', 'bike', 'fly' (drone) or 'tour' */
    mode: 'title',
    /** seconds of game time */
    time: 0,
    /** index of the landmark to find next */
    target: 0,
    /** photo mode, and its zoom */
    shooting: false,
    zoom: 1,
    /** where the player wants to look; the camera follows a moment later */
    yaw,
    pitch,
    /** when the view was last turned by hand */
    lastTurn: -9,
    get onFoot() {
      return this.mode == 'walk' || this.mode == 'bike';
    },
  };
}
