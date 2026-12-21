// Editable suggestions for 2026 pro teams. Keep names aligned with the PC filters.
// Reference directories: nba.com/teams, wnba.com/faq, nfl.com/teams,
// mlb.com/team, nhl.com/info/teams and thepwhl.com/en.
globalThis.teamsByLeague = {
  NBA: [
    'Philadelphia 76ers', 'Atlanta Hawks', 'Boston Celtics', 'Brooklyn Nets', 'Charlotte Hornets',
    'Chicago Bulls', 'Cleveland Cavaliers', 'Dallas Mavericks', 'Denver Nuggets', 'Detroit Pistons',
    'Golden State Warriors', 'Houston Rockets', 'Indiana Pacers', 'Los Angeles Clippers', 'Los Angeles Lakers',
    'Memphis Grizzlies', 'Miami Heat', 'Milwaukee Bucks', 'Minnesota Timberwolves', 'New Orleans Pelicans',
    'New York Knicks', 'Oklahoma City Thunder', 'Orlando Magic', 'Phoenix Suns', 'Portland Trail Blazers',
    'Sacramento Kings', 'San Antonio Spurs', 'Toronto Raptors', 'Utah Jazz', 'Washington Wizards'
  ],
  WNBA: [
    'Dallas Wings', 'Atlanta Dream', 'Chicago Sky', 'Connecticut Sun', 'Golden State Valkyries',
    'Indiana Fever', 'Las Vegas Aces', 'Los Angeles Sparks', 'Minnesota Lynx', 'New York Liberty',
    'Phoenix Mercury', 'Portland Fire', 'Seattle Storm', 'Toronto Tempo', 'Washington Mystics'
  ],
  NFL: [
    'Philadelphia Eagles', 'Arizona Cardinals', 'Atlanta Falcons', 'Baltimore Ravens', 'Buffalo Bills',
    'Carolina Panthers', 'Chicago Bears', 'Cincinnati Bengals', 'Cleveland Browns', 'Dallas Cowboys',
    'Denver Broncos', 'Detroit Lions', 'Green Bay Packers', 'Houston Texans', 'Indianapolis Colts',
    'Jacksonville Jaguars', 'Kansas City Chiefs', 'Las Vegas Raiders', 'Los Angeles Chargers',
    'Los Angeles Rams', 'Miami Dolphins', 'Minnesota Vikings', 'New England Patriots', 'New Orleans Saints',
    'New York Giants', 'New York Jets', 'Pittsburgh Steelers', 'San Francisco 49ers', 'Seattle Seahawks',
    'Tampa Bay Buccaneers', 'Tennessee Titans', 'Washington Commanders'
  ],
  MLB: [
    'Philadelphia Phillies', 'Arizona Diamondbacks', 'Athletics', 'Atlanta Braves', 'Baltimore Orioles',
    'Boston Red Sox', 'Chicago Cubs', 'Chicago White Sox', 'Cincinnati Reds', 'Cleveland Guardians',
    'Colorado Rockies', 'Detroit Tigers', 'Houston Astros', 'Kansas City Royals', 'Los Angeles Angels',
    'Los Angeles Dodgers', 'Miami Marlins', 'Milwaukee Brewers', 'Minnesota Twins', 'New York Mets',
    'New York Yankees', 'Pittsburgh Pirates', 'San Diego Padres', 'San Francisco Giants', 'Seattle Mariners',
    'St. Louis Cardinals', 'Tampa Bay Rays', 'Texas Rangers', 'Toronto Blue Jays', 'Washington Nationals'
  ],
  NHL: [
    'Philadelphia Flyers', 'Anaheim Ducks', 'Boston Bruins', 'Buffalo Sabres', 'Calgary Flames',
    'Carolina Hurricanes', 'Chicago Blackhawks', 'Colorado Avalanche', 'Columbus Blue Jackets',
    'Dallas Stars', 'Detroit Red Wings', 'Edmonton Oilers', 'Florida Panthers', 'Los Angeles Kings',
    'Minnesota Wild', 'Montreal Canadiens', 'Nashville Predators', 'New Jersey Devils', 'New York Islanders',
    'New York Rangers', 'Ottawa Senators', 'Pittsburgh Penguins', 'San Jose Sharks', 'Seattle Kraken',
    'St. Louis Blues', 'Tampa Bay Lightning', 'Toronto Maple Leafs', 'Utah Mammoth', 'Vancouver Canucks',
    'Vegas Golden Knights', 'Washington Capitals', 'Winnipeg Jets'
  ],
  PWHL: [
    'Boston Fleet', 'Detroit Clutch', 'Hamilton Havoc', 'Minnesota Frost', 'Montréal Victoire',
    'New York Sirens', 'Ottawa Charge', 'San Jose Sea Lions', 'Seattle Torrent', 'Toronto Sceptres',
    'Vancouver Goldeneyes', 'Vegas Vanguards'
  ]
}
globalThis.teamSuggestions = {
  Basketball: [...teamsByLeague.WNBA, ...teamsByLeague.NBA],
  Football: teamsByLeague.NFL,
  Baseball: teamsByLeague.MLB,
  Hockey: [...teamsByLeague.NHL, ...teamsByLeague.PWHL],
  Other: []
}

globalThis.collegeSuggestions = [
  'Temple', 'Michigan State', 'Villanova', 'Ohio State', 'Penn State', 'Penn', 'Drexel', 'La Salle',
  "Saint Joseph's", 'Alabama', 'Arizona', 'Arizona State', 'Arkansas', 'Auburn', 'Baylor', 'Boston College',
  'Boston University', 'BYU', 'California', 'Cincinnati', 'Clemson', 'Colorado', 'Creighton', 'Delaware',
  'Duke', 'Florida', 'Florida State', 'Georgetown', 'Georgia', 'Georgia Tech', 'Gonzaga', 'Harvard',
  'Houston', 'Illinois', 'Indiana', 'Iowa', 'Iowa State', 'Kansas', 'Kansas State', 'Kentucky', 'Louisville',
  'LSU', 'Maine', 'Marquette', 'Maryland', 'Miami', 'Michigan', 'Minnesota', 'Minnesota Duluth',
  'Mississippi State', 'Missouri', 'NC State', 'Nebraska', 'North Carolina', 'North Dakota', 'Northeastern',
  'Northwestern', 'Notre Dame', 'Oklahoma', 'Oklahoma State', 'Ole Miss', 'Oregon', 'Oregon State',
  'Pittsburgh', 'Princeton', 'Providence', 'Purdue', 'Rutgers', 'Seton Hall', 'South Carolina', 'Stanford',
  "St. John's", 'Syracuse', 'TCU', 'Tennessee', 'Texas', 'Texas A&M', 'Texas Tech', 'UCLA', 'UConn',
  'USC', 'Utah', 'Vanderbilt', 'Virginia', 'Virginia Tech', 'Wake Forest', 'Washington', 'Washington State',
  'West Virginia', 'Wisconsin', 'Xavier', 'Yale'
]
