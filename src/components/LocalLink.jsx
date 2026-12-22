import { Link } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import { withLang } from '../utils/locale';

// react-router's Link, in the current language: to="/projects/27" goes to
// /ar/projects/27 on the Arabic site. Public pages import this instead of
// Link, so no address has to spell out its language.
const LocalLink = ({ to, ...rest }) => {
  const { lang } = useLang();
  return <Link to={withLang(to, lang)} {...rest} />;
};

export default LocalLink;
