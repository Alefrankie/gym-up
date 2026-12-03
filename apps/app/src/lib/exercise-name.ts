import { exerciseNameFor } from '@gym-up/contracts';
import { i18n } from '#lib/i18n';

/**
 * The name to show for an exercise in the current language. The API stores system exercises under their English
 * name; in Spanish and Portuguese they read from the shared translation tables. Custom exercises keep their name.
 */
export const exerciseName = (name: string): string => exerciseNameFor(name, i18n.locale);
