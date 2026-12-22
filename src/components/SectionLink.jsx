import { Link, useLocation } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import { withLang, isHomePath } from '../utils/locale';

// A link to a section of the home page ("#services"). On the home page itself
// it is a plain anchor; elsewhere it goes to the home page, in the current
// language, and on to the section.
const SectionLink = ({ to, children, ...rest }) => {
  const { pathname } = useLocation();
  const { lang } = useLang();
  if (isHomePath(pathname)) return <a href={to} {...rest}>{children}</a>;
  return <Link to={withLang(to === '#home' ? '/' : `/${to}`, lang)} {...rest}>{children}</Link>;
};

export default SectionLink;
