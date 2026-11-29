import { createContext, useContext } from 'react';

/** True inside the signed-in sidebar layout (AppShell), which already pads the page. */
export const ShellContext = createContext(false);

export const useInShell = () => useContext(ShellContext);
