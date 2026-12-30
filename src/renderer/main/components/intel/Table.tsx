// A sortable table. Values come from the phone, so they are only ever rendered
// as text by React, never as HTML.
import { useMemo, useState } from 'react'
import { cellText, IColumn, sortRows } from './rows'
import AppName from './AppName'
import Style from './Scan.module.scss'

interface IProps<T> {
  rows: T[]
  columns: IColumn<T>[]
  rowKey: (row: T) => string
  selected: string | null
  onSelect: (key: string) => void
  defaultSort?: { id: string; descending: boolean }
}

export default function Table<T>(props: IProps<T>) {
  const { rows, columns, rowKey, selected } = props
  const [sort, setSort] = useState(
    props.defaultSort ?? { id: columns[0].id, descending: false }
  )

  const sorted = useMemo(() => {
    const column = columns.find((c) => c.id === sort.id) ?? columns[0]
    return sortRows(rows, column, sort.descending)
  }, [rows, columns, sort])

  // The largest value of each column that draws bars
  const largest = useMemo(
    () =>
      new Map(
        columns
          .filter((c) => c.bar)
          .map((c) => [
            c.id,
            rows.reduce((max, row) => Math.max(max, Number(c.value(row))), 0),
          ])
      ),
    [rows, columns]
  )

  return (
    <div className={Style.tableScroll}>
      <table className={Style.table}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.id}
                className={c.numeric ? Style.numeric : ''}
                onClick={() =>
                  setSort({
                    id: c.id,
                    // Numbers start with the largest
                    descending:
                      sort.id === c.id ? !sort.descending : !!c.numeric,
                  })
                }
              >
                {c.title}
                {sort.id === c.id ? (sort.descending ? ' ▼' : ' ▲') : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => {
            const key = rowKey(row)
            return (
              <tr
                key={key}
                className={key === selected ? Style.selected : ''}
                onClick={() => props.onSelect(key)}
              >
                {columns.map((c) => {
                  const text = cellText(c, row)
                  const app = c.app?.(row)
                  return (
                    <td
                      key={c.id}
                      className={c.numeric ? Style.numeric : ''}
                      title={app?.packageName ?? text}
                    >
                      {app?.packageName ? (
                        <AppName
                          name={text}
                          packageName={app.packageName}
                          icon={app.icon}
                        />
                      ) : c.bar ? (
                        <Bar
                          share={Number(c.value(row)) / largest.get(c.id)!}
                          text={text}
                        />
                      ) : (
                        text
                      )}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Bar(props: { share: number; text: string }) {
  const { share, text } = props

  return (
    <span className={Style.barCell}>
      <span className={Style.barTrack}>
        {share > 0 && (
          <span className={Style.bar} style={{ width: `${share * 100}%` }} />
        )}
      </span>
      <span className={Style.barValue}>{text}</span>
    </span>
  )
}
