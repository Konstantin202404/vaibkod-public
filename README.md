# ВайбКод с Улыбкой — публичная витрина (только триалы)

Сейчас наружу отдаются **только триал-версии**. Полные продукты не публикую.

## Опубликовано

- Репозиторий: https://github.com/Konstantin202404/vaibkod-public
- Витрина триалов: https://konstantin202404.github.io/vaibkod-public/
- Вес: https://konstantin202404.github.io/vaibkod-public/w/
- АД: https://konstantin202404.github.io/vaibkod-public/bp/
- Нутрициолог: https://konstantin202404.github.io/vaibkod-public/pn/
- Обхваты: https://konstantin202404.github.io/vaibkod-public/bm/
- Глюкоза: https://konstantin202404.github.io/vaibkod-public/g/
- Дыхание: https://konstantin202404.github.io/vaibkod-public/rb/
- Дыши: https://konstantin202404.github.io/vaibkod-public/ds/
- Мини-игры (15 штук): https://konstantin202404.github.io/vaibkod-public/igry/
  - Поле чудес: https://konstantin202404.github.io/vaibkod-public/igry/pole-chudes/
  - Наведи порядок: https://konstantin202404.github.io/vaibkod-public/igry/poryadok/
  - Тихий аквариум: https://konstantin202404.github.io/vaibkod-public/igry/akvarium/
  - Морской бой: Перископ: https://konstantin202404.github.io/vaibkod-public/igry/periscope/
  - Небесный бой: Кабина пилота: https://konstantin202404.github.io/vaibkod-public/igry/aviation/
  - и ещё 11 игр в папке `igry/`
- Наведи порядок (отдельная мини-игра): https://konstantin202404.github.io/vaibkod-public/navedi-poryadok/
- Сайты под ключ (живые демо лендингов): https://konstantin202404.github.io/vaibkod-public/sayty/
- Портфолио кейсов: https://konstantin202404.github.io/vaibkod-public/sayty/portfolio/
- QR: папка `qr/`
- Слайды карусели для ВК: папка `carousel/`

## Кодовые слова

- Весовой Трекер → `трекер`
- Трекер АД и пульса → `давление`
- Нутрициолог → `нутрициолог`
- Обхваты тела → `обхваты`
- ГлюкоТрек → `глюкоза`
- Резонанс → `дыхание`
- Дыши → `дыши`

## Структура

```text
vaibkod-public/
  index.html
  apps/
    weight-tracker-trial/
    bp-pulse-tracker-trial/
    personal-nutritionist-trial/
    body-measurements-tracker-trial/
    glucose-tracker-trial/
    resonance-trial/
    dyshi-trial/
  igry/
    index.html          ← каталог 15 мини-игр
    akvarium/ aviation/ billiard/ kosmos/ newyear-puzzle/ periscope/ pole-chudes/ poryadok/
    pups/ sea-battle/ sklad/ slovodel/ snezhki/ tamagotchi/ yaitsa/
                        ← сами игры (index.html + game.js + style.css)
  pole-chudes/          ← редирект на igry/pole-chudes/
  navedi-poryadok/
  sayty/
    index.html          ← живые демо лендингов (кнопки/запись/админка)
    volna/ glyanets/ topor/ pion/   ← сами лендинги (dist)
    portfolio/          ← кейсы с описанием, скринами и PDF
  portfolio/            ← редирект на sayty/
  carousel/
  qr/
  w/ bp/ pn/ bm/ g/ rb/ ds/ all/
```

## Важно

Рабочие полные версии остаются только локально в `products/` проекта `vaibkod-glass-saas`.
