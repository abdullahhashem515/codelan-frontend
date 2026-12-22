import { motion } from 'framer-motion';

// A card's outer box. It used to tilt in 3D under the pointer and throw a
// coloured spotlight after it; that read as a toy rather than a company, so
// the card now stays still and only its own border and shadow (set by the
// caller's classes) respond to hover. The name and props are kept so every
// caller works unchanged, including its entrance variants.
const TiltCard = ({ children, className = '', variants, onClick, ...rest }) => (
  <motion.div variants={variants} onClick={onClick} className={className} {...rest}>
    {children}
  </motion.div>
);

export default TiltCard;
