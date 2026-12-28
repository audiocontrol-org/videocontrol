/** Every type of the scene package has to be there for an author to use. */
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
  Scene,
  SceneFiles,
  Shape,
  SheetLook,
  Stage,
  Track,
  TrackOptions,
  WarmPrintSettings,
  Word,
} from '@videocontrol/scene'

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
  scene: [Layer, Random, Scene, SceneFiles, Stage]
  words: [PlacedLetter, Track, TrackOptions, Word]
}
