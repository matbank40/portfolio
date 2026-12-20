export const telegram = 'https://t.me/kmonaen'
export const github = 'https://github.com/matbank40'
export const base = import.meta.env.BASE_URL.replace(/\/$/, '')
export type Project = {name: string, text: string, url?: string, action?: string, status?: string, image?: string}
export const projects: Project[] = [
  {
    name: 'Матбанк',
    text: '1148 заданий профильной математики из открытого банка ФИПИ. Разложены по номерам экзамена, решаются прямо на сайте, собираются в вариант и скачиваются в PDF',
    action: 'Открыть matbank.ru', url: 'https://matbank.ru', image: 'matbank',
  },
  {
    name: 'Лунные кратеры',
    text: 'Нейросеть YOLOv8 находит кратеры на снимках Луны и измеряет их. Первое место на калужской конференции памяти К. Э. Циолковского, ноябрь 2026',
  },
  {
    name: 'PC Time',
    text: 'Показывает, сколько времени уходит на компьютер и на какие программы. Живёт в трее Windows, в интернет не выходит, код открыт',
    action: 'Скачать с GitHub', url: github + '/pc-time', image: 'pc-apps',
  },
  {
    name: 'Бот для дискотеки',
    text: 'Телеграм-бот школьной дискотеки: регистрация, билет с QR-кодом, проверка на входе',
  },
  {
    name: 'Школьный ИИ', status: 'в работе',
    text: 'Учитель диктует оценки, программа заносит их в журнал после его подтверждения. Данные не покидают школу',
  },
  {
    name: 'Автобусы', status: 'в работе',
    text: 'Прогноз прибытия без GPS: маячки на остановках и датчик в салоне',
  },
  {
    name: 'Тыловик', status: 'в работе',
    text: 'Игра про водителя грузовика снабжения. Фронт воюет сам, вы возите то, без чего он остановится. Делаем вдвоём с другом на Godot',
  },
  {
    name: 'Плагнет', status: 'перезапуск',
    text: 'Бесплатная проверка текста на заимствования по многим источникам',
  },
]
export const number = (i: number) => String(i).padStart(2, '0')

