import React from 'react';
import './Layout.css';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  return (
    <div className="editor-layout">
      <header className="editor-header">
        <h1>Vite Play Video Editor</h1>
      </header>
      <main className="editor-main">
        {children}
      </main>
      <footer className="editor-footer">
        <p>© {new Date().getFullYear()} Vite Play Video Editor</p>
      </footer>
    </div>
  );
};

export default Layout;