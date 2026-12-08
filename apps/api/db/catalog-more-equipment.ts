// New machine and cable exercises (DR-0041 phase 2). Spanish names live in @gym-up/contracts.
import type { CatalogExercise } from './catalog';

export const MORE_EQUIPMENT: CatalogExercise[] = [
  // Machines: plate-loaded and selectorized
  {
    name: 'Plate-Loaded Chest Press',
    primary: 'chest',
    secondary: ['triceps', 'shoulders'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Ajusta el asiento para que las asas queden a la altura de la mitad del pecho.\n2. Junta los omóplatos y empuja las asas hasta casi extender los codos.\n3. Vuelve despacio hasta notar el estiramiento en el pecho.',
  },
  {
    name: 'Plate-Loaded Incline Chest Press',
    primary: 'chest',
    secondary: ['shoulders', 'triceps'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Ajusta el asiento para que las asas queden a la altura de la parte alta del pecho.\n2. Empuja hacia arriba y al frente sin despegar la espalda del respaldo.\n3. Baja de forma controlada hasta que las manos lleguen cerca de los hombros.',
  },
  {
    name: 'Plate-Loaded Decline Chest Press',
    primary: 'chest',
    secondary: ['triceps'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Siéntate con la espalda apoyada y las asas a la altura de la parte baja del pecho.\n2. Empuja hacia abajo y al frente hasta casi extender los codos.\n3. Vuelve despacio sin dejar que los hombros se adelanten.',
  },
  {
    name: 'Plate-Loaded Shoulder Press',
    primary: 'shoulders',
    secondary: ['triceps'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Ajusta el asiento para que las asas queden a la altura de los hombros.\n2. Empuja hacia arriba hasta casi extender los codos sin arquear la espalda.\n3. Baja despacio hasta que las manos vuelvan a la altura de las orejas.',
  },
  {
    name: 'Seated Dip Machine',
    primary: 'triceps',
    secondary: ['chest', 'shoulders'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Siéntate con la espalda apoyada y agarra las asas a los lados del cuerpo.\n2. Empuja hacia abajo hasta extender los codos por completo.\n3. Sube despacio hasta que los codos formen unos 90 grados.\nConsejo: mantén los codos pegados al cuerpo para centrar el trabajo en el tríceps.',
  },
  {
    name: 'Plate-Loaded Lat Pulldown',
    primary: 'lats',
    secondary: ['biceps', 'upper_back'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Ajusta el rodillo sobre los muslos y agarra las asas con los brazos extendidos.\n2. Tira de las asas hacia la parte alta del pecho llevando los codos hacia abajo.\n3. Sube despacio hasta estirar los brazos sin soltar la tensión.',
  },
  {
    name: 'Plate-Loaded Low Row',
    primary: 'lats',
    secondary: ['upper_back', 'biceps'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Siéntate con el pecho apoyado en el soporte y agarra las asas bajas.\n2. Tira de las asas hacia la cadera llevando los codos atrás y pegados al cuerpo.\n3. Vuelve despacio hasta estirar los brazos y notar la espalda estirada.',
  },
  {
    name: 'Machine Pullover',
    primary: 'lats',
    secondary: ['chest'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Ajusta el asiento para que los hombros queden alineados con el eje de la máquina.\n2. Apoya los brazos en las almohadillas y llévalas desde arriba hasta los muslos.\n3. Vuelve despacio hacia arriba hasta notar el estiramiento en los dorsales.',
  },
  {
    name: 'Plate-Loaded Shrug',
    primary: 'traps',
    secondary: [],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Colócate de pie en la máquina y agarra las asas con los brazos estirados.\n2. Sube los hombros hacia las orejas sin doblar los codos.\n3. Aguanta un segundo arriba y baja despacio.',
  },
  {
    name: 'Back Extension Machine',
    primary: 'lower_back',
    secondary: ['glutes', 'hamstrings'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Siéntate con la almohadilla en la parte alta de la espalda y los pies fijos.\n2. Empuja hacia atrás extendiendo el tronco hasta quedar ligeramente inclinado.\n3. Vuelve despacio hacia delante sin redondear la espalda.',
  },
  {
    name: 'Rotary Torso Machine',
    primary: 'abdominals',
    secondary: [],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Siéntate con las piernas fijas y el pecho apoyado en las almohadillas.\n2. Gira el tronco hacia un lado contrayendo el abdomen, sin mover la cadera.\n3. Vuelve despacio al centro y completa las repeticiones hacia ambos lados.',
  },
  {
    name: 'V-Squat Machine',
    primary: 'quadriceps',
    secondary: ['glutes'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Colócate con los hombros bajo las almohadillas y los pies a la anchura de la cadera.\n2. Baja doblando rodillas y cadera hasta que los muslos queden paralelos.\n3. Empuja con todo el pie hasta subir sin bloquear las rodillas.',
  },
  {
    name: 'Reverse Hack Squat',
    primary: 'quadriceps',
    secondary: ['glutes', 'hamstrings'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Colócate de cara al respaldo, con el pecho apoyado y los hombros bajo las almohadillas.\n2. Baja llevando la cadera atrás hasta que los muslos queden paralelos.\n3. Empuja con los talones hasta volver arriba apretando los glúteos.',
  },
  {
    name: 'Kneeling Leg Curl',
    primary: 'hamstrings',
    secondary: ['calves'],
    equipment: 'machine',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Apoya una rodilla en la almohadilla y coloca el talón de la otra pierna bajo el rodillo.\n2. Flexiona la rodilla llevando el talón hacia el glúteo.\n3. Baja despacio hasta casi extender la pierna y cambia de lado al terminar.',
  },
  {
    name: 'Horizontal Leg Press',
    primary: 'quadriceps',
    secondary: ['glutes', 'hamstrings'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Siéntate con la espalda apoyada y los pies en la plataforma a la anchura de la cadera.\n2. Empuja la plataforma hasta casi extender las piernas sin bloquear las rodillas.\n3. Vuelve despacio hasta que las rodillas formen unos 90 grados.',
  },
  {
    name: 'Vertical Leg Press',
    primary: 'quadriceps',
    secondary: ['glutes'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Túmbate con la espalda apoyada y los pies en la plataforma, encima de la cadera.\n2. Quita los seguros y baja la plataforma doblando las rodillas hacia el pecho.\n3. Empuja hacia arriba hasta casi extender las piernas sin despegar la cadera.',
  },
  {
    name: 'Wide Stance Leg Press',
    primary: 'quadriceps',
    secondary: ['glutes', 'adductors'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Coloca los pies más abiertos que los hombros, en la parte alta de la plataforma.\n2. Baja despacio llevando las rodillas en la dirección de las puntas de los pies.\n3. Empuja con los talones hasta casi extender las piernas.',
  },
  {
    name: 'Four Way Neck Machine',
    primary: 'neck',
    secondary: [],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Ajusta el asiento para que la almohadilla quede a la altura de la cabeza.\n2. Empuja la almohadilla con la cabeza hacia delante, atrás o a un lado.\n3. Vuelve despacio y usa un peso ligero que puedas controlar.\nConsejo: no des tirones; el cuello responde mejor a movimientos lentos.',
  },
  {
    name: 'Smith Machine Front Squat',
    primary: 'quadriceps',
    secondary: ['glutes', 'abdominals'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Apoya la barra sobre la parte delantera de los hombros con los codos altos.\n2. Baja en sentadilla con el tronco erguido hasta que los muslos queden paralelos.\n3. Empuja con todo el pie hasta subir sin bajar los codos.',
  },
  {
    name: 'Smith Machine Upright Row',
    primary: 'shoulders',
    secondary: ['traps'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Agarra la barra a la anchura de los hombros con los brazos estirados.\n2. Sube la barra pegada al cuerpo llevando los codos hacia fuera y arriba.\n3. Para cuando los codos lleguen a la altura de los hombros y baja despacio.',
  },
  {
    name: 'Smith Machine Reverse Lunge',
    primary: 'quadriceps',
    secondary: ['glutes', 'hamstrings'],
    equipment: 'machine',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Colócate con la barra sobre la parte alta de la espalda y los pies juntos.\n2. Da un paso atrás y baja hasta que la rodilla trasera casi toque el suelo.\n3. Empuja con la pierna delantera para volver y cambia de lado al terminar.',
  },
  {
    name: 'Smith Machine Deadlift',
    primary: 'hamstrings',
    secondary: ['glutes', 'lower_back', 'traps'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Colócate con la barra sobre la mitad del pie y agárrala a la anchura de los hombros.\n2. Con la espalda recta, sube extendiendo cadera y rodillas a la vez.\n3. Baja la barra pegada a las piernas llevando la cadera atrás.',
  },
  {
    name: 'Smith Machine Good Morning',
    primary: 'hamstrings',
    secondary: ['lower_back', 'glutes'],
    equipment: 'machine',
    type: 'weight_reps',
    instructions:
      '1. Apoya la barra sobre la parte alta de la espalda con las rodillas algo flexionadas.\n2. Inclina el tronco llevando la cadera atrás hasta notar el estiramiento femoral.\n3. Vuelve a la posición erguida apretando los glúteos y con la espalda recta.',
  },

  // Cables and pulleys
  {
    name: 'Cable Reverse Curl',
    primary: 'biceps',
    secondary: ['forearms'],
    equipment: 'cable',
    type: 'weight_reps',
    instructions:
      '1. Agarra la barra de la polea baja con las palmas hacia abajo.\n2. Flexiona los codos subiendo la barra sin separar los codos del cuerpo.\n3. Baja despacio hasta extender los brazos.',
  },
  {
    name: 'Lying Cable Curl',
    primary: 'biceps',
    secondary: ['forearms'],
    equipment: 'cable',
    type: 'weight_reps',
    instructions:
      '1. Túmbate en el suelo o en un banco con los pies hacia la polea baja.\n2. Agarra la barra con los brazos estirados y los codos junto al cuerpo.\n3. Flexiona los codos llevando la barra hacia la frente y baja despacio.',
  },
  {
    name: 'Cable Concentration Curl',
    primary: 'biceps',
    secondary: [],
    equipment: 'cable',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Siéntate junto a la polea baja con el codo apoyado en la cara interna del muslo.\n2. Flexiona el codo llevando el agarre hacia el hombro.\n3. Baja despacio hasta extender el brazo y cambia de lado al terminar.',
  },
  {
    name: 'Lying Cable Tricep Extension',
    primary: 'triceps',
    secondary: [],
    equipment: 'cable',
    type: 'weight_reps',
    instructions:
      '1. Túmbate en un banco con la cabeza hacia la polea baja y agarra la barra o la cuerda.\n2. Con los codos apuntando al techo, extiende los brazos hasta estirarlos.\n3. Baja despacio flexionando solo los codos.',
  },
  {
    name: 'Single Arm Cable Overhead Extension',
    primary: 'triceps',
    secondary: [],
    equipment: 'cable',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Ponte de espaldas a la polea y agarra el estribo con una mano detrás de la cabeza.\n2. Extiende el codo hasta estirar el brazo por encima de la cabeza.\n3. Baja despacio hasta notar el estiramiento y cambia de lado al terminar.',
  },
  {
    name: 'Cross Body Cable Tricep Extension',
    primary: 'triceps',
    secondary: [],
    equipment: 'cable',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Agarra la polea alta del lado contrario con el codo flexionado frente al pecho.\n2. Extiende el codo hacia fuera y abajo hasta estirar el brazo.\n3. Vuelve despacio y cambia de lado al terminar.',
  },
  {
    name: 'Single Arm Cable Chest Press',
    primary: 'chest',
    secondary: ['triceps', 'shoulders'],
    equipment: 'cable',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Ponte de espaldas a la polea, con un pie adelantado y el agarre a la altura del pecho.\n2. Empuja hacia delante hasta extender el brazo sin girar el tronco.\n3. Vuelve despacio y cambia de lado al terminar.',
  },
  {
    name: 'Incline Cable Chest Press',
    primary: 'chest',
    secondary: ['shoulders', 'triceps'],
    equipment: 'cable',
    type: 'weight_reps',
    instructions:
      '1. Coloca un banco inclinado entre las poleas bajas y agarra un estribo con cada mano.\n2. Empuja hacia arriba y al frente hasta casi juntar las manos.\n3. Baja despacio hasta que las manos queden a la altura del pecho.',
  },
  {
    name: 'Cable Y Raise',
    primary: 'shoulders',
    secondary: ['traps', 'upper_back'],
    equipment: 'cable',
    type: 'weight_reps',
    instructions:
      '1. Agarra los cables de las poleas bajas cruzados: el derecho con la mano izquierda.\n2. Sube los brazos estirados en diagonal hasta formar una Y sobre la cabeza.\n3. Baja despacio sin encoger los hombros.',
  },
  {
    name: 'Single Arm Cable Rear Delt Fly',
    primary: 'shoulders',
    secondary: ['upper_back'],
    equipment: 'cable',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Agarra el cable de la polea del lado contrario a la altura del hombro.\n2. Abre el brazo estirado hacia atrás hasta que quede en línea con el hombro.\n3. Vuelve despacio cruzando por delante del cuerpo y cambia de lado al terminar.',
  },
  {
    name: 'Cable High Row',
    primary: 'upper_back',
    secondary: ['shoulders', 'biceps'],
    equipment: 'cable',
    type: 'weight_reps',
    instructions:
      '1. Agarra la cuerda o la barra de la polea alta con los brazos estirados.\n2. Tira hacia la parte alta del pecho con los codos abiertos a la altura de los hombros.\n3. Junta los omóplatos un segundo y vuelve despacio.',
  },
  {
    name: 'Reverse Grip Cable Row',
    primary: 'lats',
    secondary: ['upper_back', 'biceps'],
    equipment: 'cable',
    type: 'weight_reps',
    instructions:
      '1. Siéntate frente a la polea baja y agarra la barra con las palmas hacia arriba.\n2. Tira de la barra hacia el ombligo llevando los codos atrás y pegados al cuerpo.\n3. Vuelve despacio hasta estirar los brazos sin redondear la espalda.',
  },
  {
    name: 'Lying Cable Pullover',
    primary: 'lats',
    secondary: ['chest', 'triceps'],
    equipment: 'cable',
    type: 'weight_reps',
    instructions:
      '1. Túmbate en un banco con la cabeza hacia la polea baja y agarra la barra o la cuerda.\n2. Con los brazos casi estirados, lleva el agarre desde detrás de la cabeza a los muslos.\n3. Vuelve despacio hasta notar el estiramiento en los dorsales.',
  },
  {
    name: 'Cable Romanian Deadlift',
    primary: 'hamstrings',
    secondary: ['glutes', 'lower_back'],
    equipment: 'cable',
    type: 'weight_reps',
    instructions:
      '1. Agarra la barra de la polea baja y ponte de pie con las rodillas algo flexionadas.\n2. Inclina el tronco llevando la cadera atrás hasta notar el estiramiento femoral.\n3. Vuelve arriba extendiendo la cadera y apretando los glúteos.',
  },
  {
    name: 'Cable Squat',
    primary: 'quadriceps',
    secondary: ['glutes'],
    equipment: 'cable',
    type: 'weight_reps',
    instructions:
      '1. Agarra la cuerda o la barra de la polea baja a la altura del pecho.\n2. Baja en sentadilla manteniendo el tronco erguido y los talones apoyados.\n3. Empuja con todo el pie hasta subir.',
  },
  {
    name: 'Cable Reverse Lunge',
    primary: 'quadriceps',
    secondary: ['glutes', 'hamstrings'],
    equipment: 'cable',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Agarra el estribo de la polea baja y ponte de pie frente a ella.\n2. Da un paso atrás y baja hasta que la rodilla trasera casi toque el suelo.\n3. Empuja con la pierna delantera para volver y cambia de lado al terminar.',
  },
  {
    name: 'Standing Cable Leg Curl',
    primary: 'hamstrings',
    secondary: [],
    equipment: 'cable',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Ajusta la tobillera a la polea baja y ponte de pie frente a ella, agarrado al soporte.\n2. Flexiona la rodilla llevando el talón hacia el glúteo sin mover el muslo.\n3. Baja despacio y cambia de pierna al terminar.',
  },
  {
    name: 'Cable Side Bend',
    primary: 'abdominals',
    secondary: ['lower_back'],
    equipment: 'cable',
    type: 'weight_reps',
    unilateral: true,
    instructions:
      '1. Ponte de lado a la polea baja y agarra el estribo con la mano más cercana.\n2. Inclina el tronco hacia el lado contrario contrayendo el oblicuo.\n3. Vuelve despacio sin girar el tronco y cambia de lado al terminar.',
  },
  {
    name: 'Cable Reverse Crunch',
    primary: 'abdominals',
    secondary: [],
    equipment: 'cable',
    type: 'weight_reps',
    instructions:
      '1. Túmbate en el suelo con los pies hacia la polea baja y la tobillera puesta.\n2. Lleva las rodillas al pecho despegando la cadera del suelo.\n3. Baja despacio sin dejar que la zona lumbar se arquee.',
  },
  {
    name: 'Cable Reverse Wrist Curl',
    primary: 'forearms',
    secondary: [],
    equipment: 'cable',
    type: 'weight_reps',
    instructions:
      '1. Agarra la barra de la polea baja con las palmas hacia abajo y apoya los antebrazos.\n2. Sube el dorso de las manos extendiendo las muñecas.\n3. Baja despacio hasta notar el estiramiento.',
  },
];
