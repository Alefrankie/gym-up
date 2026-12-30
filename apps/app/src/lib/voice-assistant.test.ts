import { describe, expect, it } from 'vitest';
import { matchSpokenExercise, parseWorkoutVoiceCommand } from './voice-assistant';

describe('spelled-out numbers (Vosk output)', () => {
  it('reads reps and weight written as words', () => {
    expect(parseWorkoutVoiceCommand('hice diez repeticiones con ochenta kilos')).toEqual({
      type: 'log-set',
      reps: 10,
      weight: 80,
      weightUnit: 'kg',
    });
  });

  it('reads compound numbers, decimals and the set number', () => {
    expect(parseWorkoutVoiceCommand('serie uno hice ocho rex con treinta y dos coma cinco kilos')).toEqual({
      type: 'log-set',
      setNumber: 1,
      reps: 8,
      weight: 32.5,
      weightUnit: 'kg',
    });
  });

  it('reads "y medio", hundreds and a trailing set number', () => {
    expect(parseWorkoutVoiceCommand('hice doce repeticiones con ciento veinte y medio kilos en la serie dos')).toEqual({
      type: 'log-set',
      setNumber: 2,
      reps: 12,
      weight: 120.5,
      weightUnit: 'kg',
    });
  });

  it('reads Portuguese (pt-PT) spelled-out numbers, decimals and halves', () => {
    expect(parseWorkoutVoiceCommand('fiz dez repetições com oitenta quilos')).toEqual({
      type: 'log-set',
      reps: 10,
      weight: 80,
      weightUnit: 'kg',
    });
    expect(parseWorkoutVoiceCommand('série dois fiz oito reps com trinta e dois vírgula cinco quilos')).toEqual({
      type: 'log-set',
      setNumber: 2,
      reps: 8,
      weight: 32.5,
      weightUnit: 'kg',
    });
    expect(parseWorkoutVoiceCommand('fiz doze repetições com cento e vinte e meio quilos')).toEqual({
      type: 'log-set',
      reps: 12,
      weight: 120.5,
      weightUnit: 'kg',
    });
  });

  it('accepts the mishearings recorded on the phone ("se dio", "y si", "como")', () => {
    expect(parseWorkoutVoiceCommand('se dio una y se ocho repeticiones con 32.5 kilos')).toEqual({
      type: 'log-set',
      setNumber: 1,
      reps: 8,
      weight: 32.5,
      weightUnit: 'kg',
    });
    expect(parseWorkoutVoiceCommand('Y sí, 10 repeticiones como 80 kilos.')).toEqual({
      type: 'log-set',
      reps: 10,
      weight: 80,
      weightUnit: 'kg',
    });
  });

  it('accepts Whisper mishearing "serie" as "sería"', () => {
    expect(parseWorkoutVoiceCommand('Sería 1. Hice 8 reps con 32,5 kg.')).toEqual({
      type: 'log-set',
      setNumber: 1,
      reps: 8,
      weight: 32.5,
      weightUnit: 'kg',
    });
  });
});

// Every input below is what tinyasr wrote for a recorded command.
describe('digits and mishearings (tinyasr output)', () => {
  it('reads "hice" written as the letters it sounds like', () => {
    expect(parseWorkoutVoiceCommand('Serie 1 y C8 repeticiones con 32,5 kilos.')).toEqual({
      type: 'log-set',
      setNumber: 1,
      reps: 8,
      weight: 32.5,
      weightUnit: 'kg',
    });
    expect(parseWorkoutVoiceCommand('ICE 10 repeticiones con 80 kilos.')).toEqual({
      type: 'log-set',
      reps: 10,
      weight: 80,
      weightUnit: 'kg',
    });
  });

  it('joins a number written as tens and units', () => {
    expect(parseWorkoutVoiceCommand('Seri 1 hice 8 repeticiones con 30 y 2,5 kilos.')).toEqual({
      type: 'log-set',
      setNumber: 1,
      reps: 8,
      weight: 32.5,
      weightUnit: 'kg',
    });
    expect(parseWorkoutVoiceCommand('Hice ocho repeticiones con cuarenta y 2,5 tilos.')).toEqual({
      type: 'log-set',
      reps: 8,
      weight: 42.5,
      weightUnit: 'kg',
    });
  });

  it('separates reps and weight written as one decimal', () => {
    const set = { type: 'log-set', reps: 8, weight: 75, weightUnit: 'kg' };
    expect(parseWorkoutVoiceCommand('Hice 8,70 y 5 kilos.')).toEqual(set);
    expect(parseWorkoutVoiceCommand('IC8,75 kilos.')).toEqual(set);
    expect(parseWorkoutVoiceCommand('Ice 8,75 kilos.')).toEqual(set);
  });

  it('leaves a decimal weight and round numbers as spoken', () => {
    expect(parseWorkoutVoiceCommand('Hice 10 repeticiones con 22,5 kilos.')).toEqual({
      type: 'log-set',
      reps: 10,
      weight: 22.5,
      weightUnit: 'kg',
    });
    expect(parseWorkoutVoiceCommand('Hice 20 repeticiones con 10 kilos.')).toEqual({
      type: 'log-set',
      reps: 20,
      weight: 10,
      weightUnit: 'kg',
    });
  });

  it('keeps a name that ends in a digit whole', () => {
    expect(parseWorkoutVoiceCommand('Ya me tomé la vitamina D3.')).toEqual({ type: 'mark-supplement', query: 'vitamina d3' });
  });

  it('accepts "kilos" heard as "tillos"', () => {
    expect(parseWorkoutVoiceCommand('Hice 10 repeticiones con 80 tillos.')).toEqual({
      type: 'log-set',
      reps: 10,
      weight: 80,
      weightUnit: 'kg',
    });
  });

  it('accepts a change of exercise without its "a" and a finished exercise said two more ways', () => {
    expect(parseWorkoutVoiceCommand('Cambia la sentadilla burgada.')).toEqual({ type: 'go-to-exercise', query: 'sentadilla burgada' });
    expect(parseWorkoutVoiceCommand('Pasa Kour de Biseps.')).toEqual({ type: 'go-to-exercise', query: 'kour de biseps' });
    expect(parseWorkoutVoiceCommand('Terminé de este ejercicio.')).toEqual({ type: 'next-exercise' });
    expect(parseWorkoutVoiceCommand('Termina este ejercicio.')).toEqual({ type: 'next-exercise' });
  });
});

describe('parseWorkoutVoiceCommand', () => {
  it('parses a spoken set with reps and metric weight', () => {
    expect(parseWorkoutVoiceCommand('Hice 10 repeticiones con 80 kilos')).toEqual({
      type: 'log-set',
      reps: 10,
      weight: 80,
      weightUnit: 'kg',
    });
  });

  it('keeps the explicitly named set number', () => {
    expect(parseWorkoutVoiceCommand('Serie 2, hice 8 reps con 32,5 kg')).toEqual({
      type: 'log-set',
      setNumber: 2,
      reps: 8,
      weight: 32.5,
      weightUnit: 'kg',
    });
  });

  it('parses imperial weights', () => {
    expect(parseWorkoutVoiceCommand('12 reps con 45 libras')).toEqual({
      type: 'log-set',
      reps: 12,
      weight: 45,
      weightUnit: 'lbs',
    });
  });

  it('recognizes advancing after finishing an exercise', () => {
    expect(parseWorkoutVoiceCommand('Terminé este ejercicio')).toEqual({ type: 'next-exercise' });
    expect(parseWorkoutVoiceCommand('Siguiente ejercicio')).toEqual({ type: 'next-exercise' });
    expect(parseWorkoutVoiceCommand('Ya terminé este ejercicio, vamos con el siguiente')).toEqual({ type: 'next-exercise' });
    expect(parseWorkoutVoiceCommand('Próximo exercício')).toEqual({ type: 'next-exercise' });
    expect(parseWorkoutVoiceCommand('Terminei este exercício, passa para o seguinte')).toEqual({ type: 'next-exercise' });
  });

  it('captures a supplement name without making an unsafe guess', () => {
    expect(parseWorkoutVoiceCommand('Ya me tomé la creatina de hoy')).toEqual({
      type: 'mark-supplement',
      query: 'creatina',
    });
    expect(parseWorkoutVoiceCommand('Ya me tomé el suplemento de hoy')).toEqual({
      type: 'mark-supplement',
      query: '',
    });
    expect(parseWorkoutVoiceCommand('Já tomei a creatina de hoje')).toEqual({
      type: 'mark-supplement',
      query: 'creatina',
    });
  });

  it('does not infer an action from unrelated or incomplete speech', () => {
    expect(parseWorkoutVoiceCommand('sube el peso la próxima vez')).toBeNull();
    expect(parseWorkoutVoiceCommand('hice unas cuantas')).toBeNull();
    expect(parseWorkoutVoiceCommand('una serie mas')).toBeNull();
    expect(parseWorkoutVoiceCommand('uma série mais')).toBeNull();
  });
});

describe('exercise names by voice', () => {
  const session = [
    'Bench Press',
    'Shoulder Press',
    'Squat',
    'Bulgarian Squat',
    'Lat Pulldown',
    'Hip Thrust',
    'Romanian Deadlift',
    'Hammer Curl',
    'My Custom Thing',
  ].map((exerciseName) => ({ exerciseId: exerciseName, exerciseName }));
  const pick = (query: string) => {
    const m = matchSpokenExercise(query, session);
    return m.kind === 'match' ? m.exercise.exerciseName : m.kind === 'ambiguous' ? m.options.map((o) => o.exerciseName) : null;
  };

  it('parses going to a named exercise', () => {
    expect(parseWorkoutVoiceCommand('Vamos con press de banca')).toEqual({ type: 'go-to-exercise', query: 'press de banca' });
    expect(parseWorkoutVoiceCommand('cambia a la sentadilla búlgara')).toEqual({ type: 'go-to-exercise', query: 'sentadilla bulgara' });
    expect(parseWorkoutVoiceCommand('Ahora toca jalón al pecho.')).toEqual({ type: 'go-to-exercise', query: 'jalon al pecho' });
    expect(parseWorkoutVoiceCommand('vamos con el siguiente')).toEqual({ type: 'next-exercise' });
    expect(parseWorkoutVoiceCommand('Ir para o supino')).toEqual({ type: 'go-to-exercise', query: 'supino' });
    expect(parseWorkoutVoiceCommand('Muda para o agachamento búlgaro')).toEqual({ type: 'go-to-exercise', query: 'agachamento bulgaro' });
  });

  it('parses the exercise named with a set', () => {
    expect(parseWorkoutVoiceCommand('Hice 10 repeticiones de press de banca con 60 kilos')).toEqual({
      type: 'log-set',
      reps: 10,
      weight: 60,
      weightUnit: 'kg',
      exercise: 'press de banca',
    });
    expect(parseWorkoutVoiceCommand('Fiz 10 repetições de supino com 60 quilos')).toEqual({
      type: 'log-set',
      reps: 10,
      weight: 60,
      weightUnit: 'kg',
      exercise: 'supino',
    });
    expect(parseWorkoutVoiceCommand('doce reps en sentadilla')).toEqual({ type: 'log-set', reps: 12, exercise: 'sentadilla' });
    expect(parseWorkoutVoiceCommand('Hice 10 repeticiones con 80 kilos')).not.toHaveProperty('exercise');
  });

  it('matches Spanish, Portuguese and English names and aliases', () => {
    expect(pick('press de banca')).toBe('Bench Press');
    expect(pick('press militar')).toBe('Shoulder Press');
    expect(pick('jalón al pecho')).toBe('Lat Pulldown');
    expect(pick('peso muerto rumano')).toBe('Romanian Deadlift');
    expect(pick('curl martillo')).toBe('Hammer Curl');
    expect(pick('hip thrust')).toBe('Hip Thrust');
    expect(pick('bench press')).toBe('Bench Press');
    expect(pick('my custom thing')).toBe('My Custom Thing');
    expect(pick('supino')).toBe('Bench Press');
    expect(pick('agachamento búlgaro')).toBe('Bulgarian Squat');
    expect(pick('peso morto romeno')).toBe('Romanian Deadlift');
    expect(pick('puxada alta')).toBe('Lat Pulldown');
  });

  it('tolerates speech-to-text slips', () => {
    expect(pick('pres de vanca')).toBe('Bench Press');
    expect(pick('sentadiya bulgara')).toBe('Bulgarian Squat');
    expect(pick('escuat')).toBe('Squat');
    expect(pick('jip trust')).toBe('Hip Thrust');
    expect(pick('halon al pecho')).toBe('Lat Pulldown');
    expect(pick('el ejercicio de rumano')).toBe('Romanian Deadlift');
  });

  it('asks instead of guessing when two exercises fit', () => {
    expect(pick('press')).toEqual(expect.arrayContaining(['Bench Press', 'Shoulder Press']));
  });

  it('finds nothing for unrelated words', () => {
    expect(pick('bicicleta')).toBeNull();
    expect(pick('hola que tal')).toBeNull();
  });
});
