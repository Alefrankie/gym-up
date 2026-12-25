import { t, type MessageKey } from '#lib/i18n';

/** API error code (its class name) to the text that tells the person what happened and what to do. */
const BY_CODE: Record<string, MessageKey> = {
  ValidationError: 'api.invalid',
  ExerciseNameTakenError: 'api.exerciseNameTaken',
  ExerciseNotFoundError: 'api.exerciseGone',
  ProgramNotFoundError: 'api.programGone',
  ProgramLimitError: 'api.programLimit',
  SupplementLimitError: 'api.supplementLimit',
  WorkoutNotFoundError: 'api.workoutGone',
  WorkoutAccessDeniedError: 'api.workoutGone',
  WorkoutOwnershipError: 'api.workoutGone',
  WorkoutAlreadyCompletedError: 'api.workoutFinished',
  NoEntriesError: 'workout.logOneSet',
  PhotoSizeExceededError: 'api.photoSize',
  UnsupportedPhotoFormatError: 'api.photoFormat',
  RecipeNotFoundError: 'recipes.notFound',
  RecipeMacrosMissingError: 'api.recipeMacros',
  OwnRecipeActionError: 'api.ownRecipe',
  OwnWorkoutLikeError: 'api.ownWorkout',
  AITimeoutError: 'api.aiTimeout',
  AIUnrecognizedFoodError: 'api.foodUnknown',
  InvalidRoutineDayError: 'api.routineDayGone',
  StreakFreezeNotAllowedError: 'api.freezeUsed',
  LogSetValidationError: 'api.invalid',
  InvalidCalorieGoalError: 'api.invalid',
  CaptionTooLongError: 'api.invalid',
  DisplayNameRequiredError: 'api.invalid',
  DisplayNameTooLongError: 'api.invalid',
  InvalidRoutineTypeError: 'api.invalid',
  InvalidWeightUnitError: 'api.invalid',
  RecipeIdTakenError: 'api.invalid',
  InvalidPhotoError: 'api.photoFormat',
  EmptyPhotoBytesError: 'api.photoFormat',
  // Deleted on another device, or by its owner, while this screen still showed it.
  CommunityNotFoundError: 'api.gone',
  SupplementNotFoundError: 'api.gone',
  PhotoNotFoundError: 'api.gone',
  RecipePhotoNotFoundError: 'api.gone',
  RecipeStepNotFoundError: 'api.gone',
  NutritionEntryNotFoundError: 'api.gone',
  FeedbackNotFoundError: 'api.gone',
  NutritionEntryOwnershipError: 'api.notYours',
  ExerciseOwnershipError: 'api.notYours',
  ProgramOwnershipError: 'api.notYours',
  NotRecipeAuthorError: 'api.notYours',
  NotWorkoutOwnerError: 'api.notYours',
};

/** One code covers several program rules, so its text decides which one was broken. */
const PROGRAM_RULES: [RegExp, MessageKey][] = [
  [/already has workouts/, 'api.programDayUsed'],
  [/at least one routine/, 'api.programNoDays'],
  [/archived exercise/, 'api.programExerciseGone'],
];

/**
 * Text for a failed request in the app's language. The API's own words are English and technical
 * (`name: Too small…`): they stay only for errors without a known code (admin and voice studio).
 */
export function apiMessage(status: number, message: string, code?: string): string {
  if (code === 'InvalidProgramError') {
    return t(PROGRAM_RULES.find(([rule]) => rule.test(message))?.[1] ?? 'api.invalid');
  }
  const known = code && BY_CODE[code];
  if (known) return t(known);
  if (status >= 500) return t('auth.error.server');
  return message;
}
