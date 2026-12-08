import React from 'react';
import { ArrowLeft, TriangleAlert } from 'lucide-react';
import { getLang, trFor } from '../i18n/lang';

export class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error("ErrorBoundary caught an error", error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            const tr = ru => trFor(getLang(), ru);
            return (
                <div className="loading-screen">
                    <div className="panel" style={{ maxWidth: '36rem', textAlign: 'center', display: 'grid', gap: '1rem' }}>
                        <h2><TriangleAlert className="ico" style={{ color: 'var(--warning, #fbbf24)' }} aria-hidden="true" /> {tr('Что-то пошло не так')}</h2>
                        <p className="muted">{tr('Эта лаборатория столкнулась с ошибкой. Можно вернуться в меню и продолжить урок.')}</p>
                        <pre style={{ color: 'var(--danger)', whiteSpace: 'pre-wrap', fontSize: '0.8rem', margin: 0 }}>
                            {this.state.error && this.state.error.toString()}
                        </pre>
                        {this.props.onReset
                            ? <button className="btn btn-primary" onClick={this.props.onReset}><ArrowLeft /> {tr('В меню')}</button>
                            : <button className="btn btn-primary" onClick={() => window.location.reload()}>{tr('Перезагрузить')}</button>}
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}
