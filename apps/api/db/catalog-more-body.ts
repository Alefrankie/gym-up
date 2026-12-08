// New unilateral and mobility exercises (DR-0041 phase 2). Spanish names live in @gym-up/contracts.
import type { CatalogExercise } from './catalog';

export const MORE_BODY: CatalogExercise[] = [
  // Unilateral: chest and shoulders
  {
    name: 'Single Arm Landmine Press',
    primary: 'shoulders',
    secondary: ['chest', 'triceps'],
    equipment: 'barbell',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Sujeta el extremo de la barra a la altura del hombro con una mano.\n2. Aprieta el abdomen y empuja la barra hacia arriba y adelante.\n3. Baja despacio hasta el hombro y repite; luego cambia de brazo.\nConsejo: no arquees la zona lumbar al empujar.',
  },
  {
    name: 'Single Arm Incline Dumbbell Press',
    primary: 'chest',
    secondary: ['shoulders', 'triceps'],
    equipment: 'dumbbell',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Túmbate en un banco inclinado con una mancuerna junto al pecho.\n2. Empuja la mancuerna hacia arriba sin dejar que el tronco gire.\n3. Baja despacio hasta el pecho y repite; luego cambia de brazo.\nConsejo: apoya la mano libre en el banco para estabilizarte.',
  },
  {
    name: 'Single Arm Dumbbell Lateral Raise',
    primary: 'shoulders',
    secondary: ['traps'],
    equipment: 'dumbbell',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Sujeta un soporte con una mano y la mancuerna con la otra junto al muslo.\n2. Sube el brazo hacia el lado hasta la altura del hombro.\n3. Baja despacio y repite; luego cambia de brazo.\nConsejo: inclínate un poco hacia el soporte para ganar rango.',
  },
  // Unilateral: back and arms
  {
    name: 'One Arm Push Up',
    primary: 'chest',
    secondary: ['triceps', 'shoulders', 'abdominals'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    styles: ['calisthenics'],
    unilateral: true,
    instructions:
      '1. Colócate en plancha con los pies separados y una mano bajo el pecho.\n2. Baja el pecho hacia el suelo sin girar la cadera.\n3. Empuja hasta estirar el brazo y repite; luego cambia de brazo.\nConsejo: empieza con la mano elevada en un banco.',
  },
  {
    name: 'Archer Push Up',
    primary: 'chest',
    secondary: ['triceps', 'shoulders'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    styles: ['calisthenics'],
    unilateral: true,
    instructions:
      '1. Colócate en plancha con las manos mucho más abiertas que los hombros.\n2. Baja hacia una mano mientras el otro brazo queda estirado.\n3. Empuja hasta arriba y repite; luego cambia de lado.',
  },
  {
    name: 'Archer Pull Up',
    primary: 'lats',
    secondary: ['biceps', 'upper_back'],
    equipment: 'pull_up_bar',
    type: 'bodyweight_reps',
    styles: ['calisthenics'],
    unilateral: true,
    instructions:
      '1. Cuélgate de la barra con un agarre muy abierto.\n2. Sube hacia una mano mientras el otro brazo se estira sobre la barra.\n3. Baja despacio y repite; luego cambia de lado.\nConsejo: domina antes las dominadas con agarre ancho.',
  },
  {
    name: 'Suitcase Carry',
    primary: 'abdominals',
    secondary: ['forearms', 'traps', 'glutes'],
    equipment: 'dumbbell',
    type: 'duration',
    unilateral: true,
    instructions:
      '1. Coge una mancuerna pesada con una mano, con el brazo pegado al costado.\n2. Camina erguido sin inclinarte hacia el lado del peso.\n3. Al terminar el tiempo, cambia la mancuerna de mano y repite.',
  },
  // Unilateral: legs and glutes
  {
    name: 'Single Leg Curl',
    primary: 'hamstrings',
    secondary: ['calves'],
    equipment: 'machine',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Ajusta la máquina de curl femoral y apoya el rodillo sobre un tobillo.\n2. Flexiona la rodilla llevando el talón hacia el glúteo.\n3. Baja despacio sin soltar la tensión y repite; luego cambia de pierna.',
  },
  {
    name: 'Lateral Step Up',
    primary: 'quadriceps',
    secondary: ['glutes', 'adductors'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    unilateral: true,
    instructions:
      '1. Ponte de lado junto a un cajón y apoya encima el pie más cercano.\n2. Empuja con esa pierna hasta subir sin impulsarte con la de abajo.\n3. Baja despacio y repite; luego cambia de pierna.\nConsejo: añade mancuernas cuando te resulte fácil.',
  },
  {
    name: 'Front Foot Elevated Split Squat',
    primary: 'quadriceps',
    secondary: ['glutes', 'adductors'],
    equipment: 'dumbbell',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Apoya el pie delantero sobre un disco o step y da un paso largo atrás.\n2. Baja la rodilla trasera hacia el suelo con el tronco recto.\n3. Empuja con la pierna delantera para subir; luego cambia de pierna.',
  },
  {
    name: 'Single Leg Box Squat',
    primary: 'quadriceps',
    secondary: ['glutes'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    unilateral: true,
    instructions:
      '1. Ponte de pie delante de un banco sobre una sola pierna.\n2. Siéntate despacio en el banco con los brazos al frente.\n3. Levántate con la misma pierna sin impulso; luego cambia de pierna.\nConsejo: es la progresión hacia la sentadilla pistol.',
  },
  {
    name: 'Shrimp Squat',
    primary: 'quadriceps',
    secondary: ['glutes'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    styles: ['calisthenics'],
    unilateral: true,
    instructions:
      '1. Apóyate en una pierna y sujeta el pie de la otra por detrás con la mano.\n2. Baja hasta tocar el suelo con la rodilla trasera.\n3. Sube empujando con la pierna de apoyo y repite; luego cambia de pierna.',
  },
  {
    name: 'Skater Squat',
    primary: 'quadriceps',
    secondary: ['glutes', 'hamstrings'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    unilateral: true,
    instructions:
      '1. Apóyate en una pierna con la otra flexionada detrás, sin sujetarla.\n2. Baja inclinando el tronco hasta que la rodilla trasera roce el suelo.\n3. Sube empujando con la pierna de apoyo; luego cambia de pierna.',
  },
  {
    name: 'B-Stance Hip Thrust',
    primary: 'glutes',
    secondary: ['hamstrings', 'quadriceps'],
    equipment: 'barbell',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Apoya la espalda en un banco con la barra sobre la cadera.\n2. Deja un pie plano y retrasa el otro apoyado solo en el talón.\n3. Sube la cadera empujando con el pie plano y baja; luego cambia de pierna.',
  },
  {
    name: 'B-Stance Romanian Deadlift',
    primary: 'hamstrings',
    secondary: ['glutes', 'lower_back'],
    equipment: 'dumbbell',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. De pie con mancuernas, retrasa un pie y apóyalo solo en la punta.\n2. Lleva la cadera atrás y baja el peso con la espalda recta.\n3. Sube empujando con la pierna delantera; luego cambia de pierna.',
  },

  // Mobility: full body and spine
  {
    name: 'World\'s Greatest Stretch',
    primary: 'full_body',
    secondary: ['hamstrings', 'glutes', 'upper_back'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    styles: ['mobility'],
    unilateral: true,
    instructions:
      '1. Da una zancada larga y apoya la mano contraria junto al pie delantero.\n2. Lleva el codo hacia el tobillo y abre el brazo hacia el techo girando.\n3. Estira la pierna delantera, vuelve y repite; luego cambia de lado.',
  },
  {
    name: 'Cat Cow',
    primary: 'lower_back',
    secondary: ['upper_back', 'abdominals'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    styles: ['mobility'],
    instructions:
      '1. Ponte a cuatro patas con las manos bajo los hombros.\n2. Al soltar el aire, redondea la espalda y mete la barbilla.\n3. Al coger aire, hunde la espalda y mira al frente; alterna despacio.',
  },
  {
    name: 'Open Book Rotation',
    primary: 'upper_back',
    secondary: ['chest', 'shoulders'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    styles: ['mobility'],
    unilateral: true,
    instructions:
      '1. Túmbate de lado con las rodillas flexionadas y los brazos al frente.\n2. Abre el brazo de arriba hacia el otro lado siguiéndolo con la mirada.\n3. Vuelve despacio sin separar las rodillas; luego cambia de lado.',
  },
  {
    name: 'Thread the Needle',
    primary: 'upper_back',
    secondary: ['shoulders'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    styles: ['mobility'],
    unilateral: true,
    instructions:
      '1. Ponte a cuatro patas con las manos bajo los hombros.\n2. Pasa un brazo por debajo del cuerpo hasta apoyar el hombro en el suelo.\n3. Vuelve y abre ese brazo hacia el techo; luego cambia de lado.',
  },
  {
    name: 'Foam Roller Thoracic Extension',
    primary: 'upper_back',
    secondary: ['lower_back'],
    equipment: 'other',
    type: 'bodyweight_reps',
    styles: ['mobility'],
    instructions:
      '1. Túmbate con el rodillo bajo la mitad de la espalda y las manos en la nuca.\n2. Extiende la espalda sobre el rodillo dejando caer la cabeza atrás.\n3. Vuelve, desplaza el rodillo unos centímetros y repite.\nConsejo: no lleves el rodillo a la zona lumbar.',
  },
  {
    name: 'Child\'s Pose',
    primary: 'lats',
    secondary: ['lower_back', 'glutes'],
    equipment: 'bodyweight',
    type: 'duration',
    styles: ['mobility'],
    instructions:
      '1. Arrodíllate, separa las rodillas y siéntate sobre los talones.\n2. Lleva los brazos al frente y apoya la frente en el suelo.\n3. Mantén 30-60 segundos respirando hondo y soltando la espalda.',
  },
  {
    name: 'Downward Dog',
    primary: 'hamstrings',
    secondary: ['calves', 'shoulders', 'lats'],
    equipment: 'bodyweight',
    type: 'duration',
    styles: ['mobility'],
    instructions:
      '1. Desde cuatro patas, sube la cadera hasta formar una V invertida.\n2. Empuja el suelo con las manos y lleva los talones hacia abajo.\n3. Mantén 30-45 segundos respirando despacio.\nConsejo: flexiona las rodillas si se te redondea la espalda.',
  },
  // Mobility: shoulders and chest
  {
    name: 'Band Shoulder Dislocate',
    primary: 'shoulders',
    secondary: ['chest', 'upper_back'],
    equipment: 'band',
    type: 'bodyweight_reps',
    styles: ['mobility'],
    instructions:
      '1. Sujeta una banda con agarre muy ancho delante de los muslos.\n2. Con los brazos estirados, pásala por encima de la cabeza hasta la espalda.\n3. Vuelve por el mismo camino y repite.\nConsejo: abre más el agarre si tienes que doblar los codos.',
  },
  {
    name: 'Wall Slide',
    primary: 'shoulders',
    secondary: ['upper_back', 'traps'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    styles: ['mobility'],
    instructions:
      '1. Apoya espalda, codos y dorso de las manos en la pared, brazos en W.\n2. Desliza los brazos hacia arriba sin despegarlos de la pared.\n3. Baja despacio a la W apretando las escápulas y repite.',
  },
  {
    name: 'Doorway Chest Stretch',
    primary: 'chest',
    secondary: ['shoulders'],
    equipment: 'bodyweight',
    type: 'duration',
    styles: ['mobility'],
    instructions:
      '1. Apoya los antebrazos en el marco de una puerta, codos a la altura del hombro.\n2. Da un paso al frente hasta notar el estiramiento en el pecho.\n3. Mantén 30 segundos respirando con calma.',
  },
  {
    name: 'Cross Body Shoulder Stretch',
    primary: 'shoulders',
    secondary: ['upper_back'],
    equipment: 'bodyweight',
    type: 'duration',
    styles: ['mobility'],
    unilateral: true,
    instructions:
      '1. Cruza un brazo estirado por delante del pecho.\n2. Con la otra mano, acércalo al cuerpo por encima del codo.\n3. Mantén 30 segundos respirando con calma; luego cambia de lado.',
  },
  {
    name: 'Sleeper Stretch',
    primary: 'shoulders',
    secondary: [],
    equipment: 'bodyweight',
    type: 'duration',
    styles: ['mobility'],
    unilateral: true,
    instructions:
      '1. Túmbate de lado con el brazo de abajo a 90 grados, codo a la altura del hombro.\n2. Con la otra mano, baja suavemente el antebrazo hacia el suelo.\n3. Mantén 30 segundos respirando despacio; luego cambia de lado.\nConsejo: para si notas dolor en la parte delantera del hombro.',
  },
  // Mobility: hips and legs
  {
    name: '90/90 Hip Switch',
    primary: 'glutes',
    secondary: ['adductors', 'abductors'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    styles: ['mobility'],
    instructions:
      '1. Siéntate con ambas rodillas flexionadas a 90 grados hacia un lado.\n2. Gira las rodillas hacia el otro lado sin usar las manos si puedes.\n3. Mantén el tronco erguido y alterna de lado a lado.',
  },
  {
    name: 'Half Kneeling Hip Flexor Stretch',
    primary: 'quadriceps',
    secondary: ['glutes', 'abdominals'],
    equipment: 'bodyweight',
    type: 'duration',
    styles: ['mobility'],
    unilateral: true,
    instructions:
      '1. Arrodíllate sobre una rodilla con el otro pie delante.\n2. Aprieta el glúteo de atrás y lleva la cadera un poco al frente.\n3. Mantén 30-45 segundos respirando hondo; luego cambia de lado.',
  },
  {
    name: 'Pigeon Stretch',
    primary: 'glutes',
    secondary: ['abductors', 'lower_back'],
    equipment: 'bodyweight',
    type: 'duration',
    styles: ['mobility'],
    unilateral: true,
    instructions:
      '1. Lleva una rodilla al frente con la espinilla cruzada y estira la otra atrás.\n2. Baja el tronco hacia el suelo con la cadera recta.\n3. Mantén 30-60 segundos respirando despacio; luego cambia de lado.',
  },
  {
    name: 'Butterfly Stretch',
    primary: 'adductors',
    secondary: ['glutes'],
    equipment: 'bodyweight',
    type: 'duration',
    styles: ['mobility'],
    instructions:
      '1. Siéntate, junta las plantas de los pies y acércalas a la cadera.\n2. Con la espalda recta, deja caer las rodillas hacia el suelo.\n3. Mantén 30-45 segundos respirando hondo.\nConsejo: no empujes las rodillas con las manos.',
  },
  {
    name: 'Cossack Squat',
    primary: 'adductors',
    secondary: ['quadriceps', 'glutes'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    styles: ['mobility'],
    instructions:
      '1. Abre mucho las piernas con las puntas un poco hacia fuera.\n2. Baja hacia un lado flexionando esa rodilla y estirando la otra pierna.\n3. Vuelve al centro y baja hacia el otro lado; alterna.',
  },
  {
    name: 'Deep Squat Hold',
    primary: 'quadriceps',
    secondary: ['adductors', 'calves', 'glutes'],
    equipment: 'bodyweight',
    type: 'duration',
    styles: ['mobility'],
    instructions:
      '1. Separa los pies al ancho de hombros y baja a sentadilla profunda.\n2. Mantén los talones en el suelo y empuja las rodillas con los codos.\n3. Aguanta 30-60 segundos respirando despacio.',
  },
  {
    name: 'Leg Swings',
    primary: 'glutes',
    secondary: ['hamstrings', 'adductors'],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    styles: ['mobility'],
    unilateral: true,
    instructions:
      '1. Apóyate en una pared y ponte sobre una pierna.\n2. Balancea la otra pierna adelante y atrás, ganando rango poco a poco.\n3. Haz las repeticiones y luego cambia de pierna.\nConsejo: también puedes balancearla de lado a lado.',
  },
  {
    name: 'Standing Quad Stretch',
    primary: 'quadriceps',
    secondary: [],
    equipment: 'bodyweight',
    type: 'duration',
    styles: ['mobility'],
    unilateral: true,
    instructions:
      '1. De pie, sujeta un pie por detrás y llévalo hacia el glúteo.\n2. Junta las rodillas y mete un poco la cadera.\n3. Mantén 30 segundos respirando con calma; luego cambia de pierna.',
  },
  {
    name: 'Band Hamstring Stretch',
    primary: 'hamstrings',
    secondary: ['calves'],
    equipment: 'band',
    type: 'duration',
    styles: ['mobility'],
    unilateral: true,
    instructions:
      '1. Túmbate boca arriba con una banda en la planta de un pie.\n2. Sube la pierna estirada tirando suavemente de la banda.\n3. Mantén 30-45 segundos respirando despacio; luego cambia de pierna.',
  },
  // Mobility: ankles and calves
  {
    name: 'Knee to Wall Ankle Mobilization',
    primary: 'calves',
    secondary: [],
    equipment: 'bodyweight',
    type: 'bodyweight_reps',
    styles: ['mobility'],
    unilateral: true,
    instructions:
      '1. Ponte frente a una pared con un pie a unos centímetros de ella.\n2. Lleva la rodilla a tocar la pared sin levantar el talón.\n3. Vuelve y repite; luego cambia de pie.\nConsejo: aleja el pie poco a poco cuando lo consigas.',
  },
  {
    name: 'Wall Calf Stretch',
    primary: 'calves',
    secondary: [],
    equipment: 'bodyweight',
    type: 'duration',
    styles: ['mobility'],
    unilateral: true,
    instructions:
      '1. Apoya las manos en la pared y lleva un pie atrás con la pierna estirada.\n2. Empuja el talón de atrás hacia el suelo hasta notar el gemelo.\n3. Mantén 30 segundos respirando con calma; luego cambia de pierna.',
  },
];
