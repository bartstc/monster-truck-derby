import { EngineSound } from "@/audio/engine-sound";
import { PowerSound } from "@/audio/power-sound";
import { TruckSounds } from "@/audio/truck-sounds";
import gamepadData from "@/data/gamepad.json";
import garageData from "@/data/garage.json";
import keyBindings from "@/data/key-bindings.json";
import touchData from "@/data/touch.json";
import { GamepadInput } from "@/input/gamepad-input";
import { Keyboard } from "@/input/keyboard";
import { DT } from "@/sim/constants";
import { powerOf } from "@/sim/powers/update-powers";
import { type InputCommand, type TruckState } from "@/sim/types";
import { type TruckTuning } from "@/sim/vehicle/truck";
import { useSoundStore } from "@/ui/stores/sound-store";

import {
  isLooping,
  loopSecondsOf,
  POWER_SOUNDS,
  type PowerSoundSpec,
} from "./power-sounds";
import { readTouch } from "./read-touch";
import { getMixer } from "./session-mixer";
import { TRUCK_TYPES } from "./truck-types";
import { engineTuningOf, truckSoundsTuningOf } from "./truck-voices";

/**
 * The test of the selected truck in the garage: the keys move the wheels, the nitro and the power, with the sounds of
 * the match. The truck stays in its place, because no sim runs.
 */
export class TestDrive {
  private readonly bus = getMixer().createSfxBus();
  private readonly keyboard = new Keyboard(window, keyBindings);
  private readonly gamepad = new GamepadInput(gamepadData);
  private readonly command: InputCommand = {
    tick: 0,
    entity: 1,
    throttle: 0,
    steer: 0,
    brake: false,
    handbrake: false,
    boost: false,
    power: false,
    flip: false,
  };
  private readonly tuning: TruckTuning;
  private readonly engine: EngineSound;
  private readonly sounds: TruckSounds;
  private readonly power: { spec: PowerSoundSpec; sound: PowerSound } | null;
  /** The speed of the wheels, in m/s. */
  private speed = 0;
  private spinRad = 0;
  private lastPowerTicks = 0;
  private wasCooling = false;

  constructor(type: string) {
    const { context, input } = this.bus;
    this.tuning = TRUCK_TYPES[type] ?? TRUCK_TYPES.junkburner;
    this.engine = new EngineSound(
      context,
      input,
      this.tuning,
      engineTuningOf(type)
    );
    this.sounds = new TruckSounds(context, input, truckSoundsTuningOf(type));
    const id = powerOf(this.tuning);
    const spec = id && POWER_SOUNDS[id];
    this.power = spec
      ? {
          spec,
          sound: new PowerSound(
            context,
            input,
            spec.recipe(loopSecondsOf(this.tuning))
          ),
        }
      : null;
  }

  /** Reads the keys and moves the truck. Call it one time for each frame. True when the player starts the power. */
  drive(prev: TruckState, curr: TruckState, seconds: number): boolean {
    const { command } = this;
    this.keyboard.read(command);
    this.gamepad.poll();
    this.gamepad.addTo(command);
    readTouch(command, touchData.steerDeadZone);
    this.changeSpeed(seconds);
    const { wheelRadius } = this.tuning.body;
    this.spinRad += (this.speed / wheelRadius) * seconds;
    for (let i = 0; i < curr.wheels.length; i++) {
      curr.wheels[i].spinRad = this.spinRad;
      // The engine reads the speed from the turn of one tick.
      prev.wheels[i].spinRad = this.spinRad - (this.speed / wheelRadius) * DT;
    }
    prev.boostActive = command.boost;
    curr.boostActive = command.boost;
    if (command.power) this.startPower();
    return command.power;
  }

  /** The sounds of this frame. Call it after the garage writes the power. */
  play(prev: TruckState, curr: TruckState): void {
    const { command, engine } = this;
    const { muted } = useSoundStore.getState();
    // As in the sim: the brake lights stop the engine sound, and a truck that goes backward does not brake.
    const throttle = command.boost ? 1 : command.throttle;
    curr.brakeLights = throttle < 0 && this.speed > 0;
    engine.update(prev, curr, throttle, muted);
    this.sounds.update(curr, throttle, false, engine.rpmShare, muted);
    this.playPower(curr, muted);
    // The lights stay on as long as the key, so they are also visible when the wheels turn backward.
    curr.brakeLights = command.throttle < 0;
    prev.brakeLights = curr.brakeLights;
  }

  /** The power fires: the strike layer, as in the match but without the crash, because there is no target. */
  release(): void {
    const { power, tuning } = this;
    // Cryo has no strike, and the ball of Demolisher sounds only at a hit.
    if (!power || tuning.cryo || tuning.wreckingBall) return;
    const { spec, sound } = power;
    if (spec.strikeEndsLoop) sound.stop();
    sound.strike(0, useSoundStore.getState().muted);
    this.engine.duck(spec.duck.db, spec.duck.seconds);
  }

  dispose(): void {
    this.keyboard.dispose();
    this.power?.sound.dispose();
    this.sounds.dispose();
    this.engine.dispose();
    this.bus.dispose();
  }

  private changeSpeed(seconds: number): void {
    const { engine, boost } = this.tuning;
    const { accel, boostAccel, brake, coast } = garageData.testDrive;
    const { throttle } = this.command;
    let goal = 0;
    let rate = coast;
    if (this.command.boost) {
      goal = boost.topSpeed;
      rate = boostAccel;
    } else if (throttle > 0) {
      goal = engine.topSpeed;
      // Without the nitro, a faster truck loses its speed slowly.
      rate = this.speed > goal ? coast : accel;
    } else if (throttle < 0) {
      goal = this.speed > 0 ? 0 : -engine.reverseTopSpeed;
      rate = this.speed > 0 ? brake : accel;
    }
    const step = rate * seconds;
    this.speed += Math.max(-step, Math.min(step, goal - this.speed));
  }

  private startPower(): void {
    const { muted } = useSoundStore.getState();
    // A press while the power is active starts it again, so the loop must stop first.
    this.power?.sound.update(false, muted);
    this.lastPowerTicks = 0;
    if (this.tuning.wreckingBall) this.power?.sound.extra(0, muted);
  }

  private playPower(truck: Readonly<TruckState>, muted: boolean): void {
    const { power, tuning } = this;
    if (!power) return;
    const { sound } = power;
    const { powerTicks } = truck;
    sound.update(isLooping(tuning, powerTicks), muted);
    if (powerTicks === 0 && this.lastPowerTicks > 0) {
      // The backfire of Bully, and the blades of Gladiator that go in.
      if (tuning.plow) sound.extra(0, muted);
      if (tuning.blades) sound.end(0, muted);
    }
    this.lastPowerTicks = powerTicks;
    const cooling = truck.powerCooldownTicks > 0;
    if (this.wasCooling && !cooling) sound.playOnce("ready", muted);
    this.wasCooling = cooling;
  }
}
