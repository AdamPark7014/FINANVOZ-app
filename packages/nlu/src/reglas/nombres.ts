/**
 * Nombres de pila y apellidos comunes en México, sin acentos (docs/06-NLU.md §9.15). Solo sirven para reconocer que una
 * palabra dictada en minúsculas es una persona («le presté 500 a luz», «a juan pérez»): no se guardan ni salen del
 * teléfono, y un nombre que no está aquí se sigue aceptando cuando la frase no deja otra lectura.
 */
const lista = (s: string): ReadonlySet<string> => new Set(s.trim().split(/\s+/));

export const NOMBRES_DE_PILA = lista(`
  aaron abel abigail abraham abril adam adan adela adolfo adrian adriana agustin aide alan alba alberto aldo alejandra
  alejandro alex alexa alexis alfonso alfredo alicia alma alondra alvaro amalia amanda amparo ana anahi andrea andres
  angel angela angeles angelica antonia antonio araceli ariadna ariana ariel armando arturo aurelio aurora axel azucena
  barbara beatriz belen benito benjamin berenice bernardo berta beto blanca brandon brenda brian bruno camila camilo
  carla carlos carmen carolina catalina cecilia celia cesar chayo chema chepe chucho clara claudia concepcion consuelo
  cristian cristina cristobal cruz cuauhtemoc cynthia dafne dalia damian dana daniel daniela dario david dayana debora
  delia denisse diana diego dolores domingo dulce edgar edith eduardo efrain elba elena eleazar elias elisa elizabeth
  eloisa elsa elvira emanuel emilia emiliano emilio emma emmanuel enrique erick erik erika ernesto esmeralda esperanza
  estefania estela esteban ester eugenia eugenio eva evelyn fabian fabiola fatima federico felipe felix fermin fernanda
  fernando fidel flor francisca francisco frida gabriel gabriela gael genaro gerardo german gilberto gisela gloria
  gonzalo graciela gregorio griselda guadalupe guillermo gustavo hector heriberto hernan hilda hugo humberto ian ignacio
  iker ines irene iris irma isaac isabel isabella ismael israel itzel ivan ivette ivonne jacinto jaime janet javier
  jazmin jennifer jeronimo jessica jesus jimena joaquin joel jonathan jorge jose josefina josue juan juana juanita
  juanito judith julia julian juliana julieta julio karen karina karla katia kevin laura leo leonardo leonel leonor
  leticia lety lidia liliana lilia lizbeth lizeth lorena lorenzo lourdes lucas lucero lucia luciana luis luisa lulu lupe
  lupita luz magdalena maite manolo manuel mar marcela marcelo marco marcos margarita maria mariana mariano maribel
  maricarmen mario marisa marisol marta martha martin mateo matias mauricio maximiliano mayra melissa memo mercedes
  miguel milagros miranda miriam moises monica montserrat nadia nancy natalia nayeli nestor nicolas noe noemi nora norma
  octavio ofelia olga olivia omar oscar osvaldo pablo pacheco paco pamela paola patricia patricio paty paula paulina
  pedro pepe perla pilar rafael ramiro ramon raquel raul rebeca regina renata rene ricardo rigoberto rita roberto rocio
  rodolfo rodrigo rogelio romina rosa rosalba rosalia rosario roxana ruben ruth salvador samanta samuel sandra santiago
  santos sara saul sebastian sergio silvia simon socorro sofia soledad sonia susana tania teresa tere tomas toño ulises
  uriel valentin valentina valeria vanessa vanesa veronica vicente victor victoria violeta virginia wendy ximena yadira
  yahir yaneth yesenia yolanda yuridia zaira zoe
  alejo ale adri angie berna caro chelo chuy chuyito coco cuca dani diego edu fer gabi gaby gera gerry goyo guille isa
  jime joss karlita lalo lola lucha male mari marce mary mau mely meche miky moni nacho nando nati nena neto nico pancho
  panchito pao pato pili poncho quique rafa ricky richi robert rober rodri rosi rosy sandy santi sebas sofi susy tavo
  teo tito tono vale vero vicky xime yola yoli
`);

export const APELLIDOS = lista(`
  acosta aguilar aguirre alanis alcantara alvarado alvarez amador anaya andrade aquino arce arellano arias arroyo avalos
  avila ayala baez balderas barajas barragan barrera barrios bautista becerra beltran benitez bermudez bernal bonilla
  bravo briones bustos caballero cabrera calderon camacho camarena campos cano cantu cardenas carmona carranza carrasco
  carrillo casas castañeda castellanos castillo castro ceballos cerda cervantes cervera chavez cisneros colin contreras
  cordero cordova corona coronado corral correa cortes cortez cruz cuevas davila delgado diaz dominguez duarte duran
  echeverria elizondo enriquez escamilla escobar escobedo espinosa espinoza esquivel estrada felix fernandez figueroa
  flores fonseca franco fuentes galindo gallardo gallegos galvan galvez gamez garcia garduño garza gil godinez gomez
  gonzalez granados guerra guerrero guevara gutierrez guzman haro heredia hernandez herrera hidalgo hinojosa huerta
  hurtado ibarra iglesias islas jaimes jaramillo jimenez juarez lara leal ledesma leon leyva lira lopez lozano lucero
  lugo luna macias maldonado manriquez manzano marin marquez marquina martinez mata medina mejia melendez mena mendez
  mendoza meneses mercado meza miranda molina monroy montalvo montero montes montiel montoya mora morales moreno mota
  muñoz murillo najera naranjo nava navarrete navarro nieto noriega novoa nuñez ocampo ochoa ojeda olivares olvera
  ordoñez orozco ortega ortiz osorio osuna pacheco padilla paez palacios palma paredes parra pastrana paz pedraza peña
  peralta perez pineda plata ponce portillo prado preciado quezada quintana quintero quiroz ramirez ramos rangel rendon
  renteria resendiz reyes reyna reynoso rico rincon rios rivas rivera robles rocha rodriguez rojas roman romero romo
  rosales rosas rubio ruelas ruiz saavedra salas salazar salcedo saldaña salgado salinas sanchez sandoval santana
  santiago santillan santos sepulveda serna serrano sierra silva solano solis sosa soto suarez tapia tejeda tellez
  tellez terrazas toledo torres tovar trejo treviño trujillo uribe valdes valdez valencia valenzuela valle vallejo
  varela vargas vasquez vazquez vega velasco velazquez velez venegas vera vergara vidal villa villalobos villanueva
  villarreal villegas yañez zamora zamudio zapata zarate zavala zepeda zuñiga
`);
