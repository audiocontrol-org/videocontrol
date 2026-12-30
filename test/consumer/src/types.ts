/** Every type of the animation package has to be there for an author to use. */
import type {
  ApplyChosen,
  ApplyEffect,
  ChosenEffect,
  Effect,
  Lamp,
  Layer,
  Letter,
  LetterLook,
  Limb,
  Moment,
  Paper,
  PlacedLetter,
  Point,
  ProjectorSettings,
  Random,
  Rect,
  Rgb,
  Animation,
  AnimationFiles,
  Shape,
  SheetLook,
  Stage,
  Track,
  TrackOptions,
  WarmPrintSettings,
  Word,
} from '@videocontrol/animation'

export interface Used {
  effects: [
    ApplyChosen,
    ApplyEffect<ProjectorSettings>,
    ChosenEffect,
    Effect<WarmPrintSettings>,
    Moment,
    Rect,
  ]
  paper: [Lamp, Letter, LetterLook, Limb, Paper, Point, Rgb, Shape, SheetLook]
  animation: [Layer, Random, Animation, AnimationFiles, Stage]
  words: [PlacedLetter, Track, TrackOptions, Word]
}
