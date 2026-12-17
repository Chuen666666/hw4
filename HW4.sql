
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET time_zone = "+00:00";

CREATE TABLE `HW4` (
  `folder` varchar(24) NOT NULL,
  `filename` varchar(24) NOT NULL,
  `name` varchar(24) DEFAULT NULL,
  `xmin` int(4) DEFAULT NULL,
  `ymin` int(4) DEFAULT NULL,
  `xmax` int(4) DEFAULT NULL,
  `ymax` int(4) DEFAULT NULL,
  `valid` tinyint(1) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;


INSERT INTO `HW4` (`folder`, `filename`, `name`, `xmin`, `ymin`, `xmax`, `ymax`, `valid`) VALUES
('pic', 'bird1.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'bird2.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'bird3.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'bird4.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'bird5.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'cat1.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'cat2.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'cat3.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'cat4.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'cat5.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'dog1.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'dog2.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'dog3.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'dog4.jpg', NULL, NULL, NULL, NULL, NULL, NULL),
('pic', 'dog5.jpg', NULL, NULL, NULL, NULL, NULL, NULL);


ALTER TABLE `HW4`
  ADD PRIMARY KEY (`filename`);
