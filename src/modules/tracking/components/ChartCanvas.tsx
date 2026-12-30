import { useEffect, useEffectEvent, useRef } from 'react';
import Chart, { type ChartConfiguration, type ChartData } from 'chart.js/auto';

interface ChartCanvasProps<T extends 'bar' | 'doughnut'> {
    id: string;
    label: string;
    type: T;
    data: ChartData<T, number[], string>;
    options: ChartConfiguration<T, number[], string>['options'];
}

/** Draws a chart once and updates it when its data changes. `options` are read only when it is created. */
export function ChartCanvas<T extends 'bar' | 'doughnut'>({ id, label, type, data, options }: ChartCanvasProps<T>) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const chart = useRef<Chart<T, number[], string> | null>(null);
    const create = useEffectEvent((element: HTMLCanvasElement) => new Chart<T, number[], string>(element, { type, data, options }));

    useEffect(() => {
        if (!canvas.current) return;
        const created = create(canvas.current);
        chart.current = created;
        return () => created.destroy();
    }, []);

    useEffect(() => {
        if (!chart.current || chart.current.data === data) return;
        chart.current.data = data;
        chart.current.update();
    }, [data]);

    return <canvas ref={canvas} id={id} role="img" aria-label={label} />;
}
