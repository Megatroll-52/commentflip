# Проверка перевода · 3.2.0

[Русский README](../README.md) · [English](#english)

Для проверки я составил 100 новых русских черновиков на 10 тем, включая 30 ответов. Три версии расширения запускались в отдельных профилях тестового Chrome. Расширение получало одинаковые тексты и контекст на локальном макете YouTube. После прогрева все 300 переводов завершились локально с отключённой сетью.

| Сравнение | 3.2 лучше | Ничья | 3.2 хуже |
| --- | ---: | ---: | ---: |
| С 3.0 | 17 | 69 | 14 |
| С 3.1 | 21 | 67 | 12 |

Сравнение выполнил один ИИ, который также составил тексты. В каждой тройке версии были перемешаны, номера и время скрыты. Сначала учитывалась точность смысла, затем естественность и уместность эмоций. Ничья возможна и при общей ошибке. Это небольшая субъективная проверка.

В 22 случаях у 3.2 хватило времени сравнить две формулировки. Трижды она выбрала вторую. Правила прямой замены на этой сотне не сработали. Некоторые короткие шутки и двусмысленные технические термины остаются сложными.

### Когда смысл теряется

**«У меня тоже есть утренняя зарядка. Я телефон с неё снимаю.»**

> I've got my morning routine too. I take my phone out of it.

Английская фраза потеряла игру слов «зарядка» как упражнение и как питание устройства. Один вариант ручной адаптации — *My morning workout? Unplugging my phone.* Это редакторский пример.

**«Три дня на острове, а по ощущениям целый отпуск.»**

> Three days on the island, but it felt like a whole vacation.

Здесь перевод точно передаёт и длительность поездки, и впечатление от неё.

## English

The evaluation used 100 new Russian drafts across ten topics, including 30 replies. Three extension versions ran in separate test Chrome profiles on the same local YouTube fixture. All 300 translations completed offline after warm-up. One AI wrote the test set and ranked the shuffled, unlabeled translations by meaning first, then by tone and fluency. These are subjective judgments on a small sample. Ties include cases where all versions made a mistake.

Version 3.2 won 17 and lost 14 comparisons against 3.0, with 69 ties. Against 3.1 it won 21, lost 12 and tied 67. It generated and compared two candidates in 22 cases, choosing the second three times. Direct replacement rules did not trigger on this set.

In the first example above, the Russian word for charging a phone can also mean morning exercise. The model missed the pun. *My morning workout? Unplugging my phone.* is an editorial suggestion. The second example preserves both the length of the trip and the speaker’s impression.
